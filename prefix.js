// Prefix-Befehle (Standard ","): ,ss ,r ,activity ,games ,stats ,help + Spiele + Anime-Aktionen
const {
  AttachmentBuilder,
  ChannelType,
  ContainerBuilder,
  GuildPremiumTier,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const store = require('../store');
const { COLOR, COLOR_DANGER, COLOR_SUCCESS } = require('../env');
const { getTextChannel } = require('../util');
const screenshot = require('../screenshot');
const games = require('./games');
const minigames = require('./minigames');
const actions = require('./actions');

const V2 = MessageFlags.IsComponentsV2;
const text = (t) => new TextDisplayBuilder().setContent(String(t).slice(0, 3900));
const sep = () => new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small);
const card = (content, color = COLOR) => ({
  flags: V2,
  components: [new ContainerBuilder().setAccentColor(color).addTextDisplayComponents(text(content))],
  allowedMentions: { parse: [] },
});
const fmt = (n) => Number(n || 0).toLocaleString('de-DE');

// ---------------- ,ss ----------------

const ssCooldown = new Map();
async function cmdScreenshot(message, args, cfg) {
  if (!screenshot.available()) return card('Screenshots gehen gerade nicht: Das Paket @napi-rs/canvas fehlt. Starte den Bot mit start.bat neu.', COLOR_DANGER);
  const last = ssCooldown.get(message.author.id) || 0;
  if (Date.now() - last < 15000) return card('Warte kurz, bevor du den nächsten Screenshot machst.', COLOR_DANGER);
  ssCooldown.set(message.author.id, Date.now());

  const count = Math.max(1, Math.min(30, parseInt(args[0], 10) || 10));
  let picked = null;
  // Antwort auf eine Nachricht: ab dieser Nachricht aufnehmen
  if (message.reference && message.reference.messageId) {
    const after = await message.channel.messages
      .fetch({ after: String(BigInt(message.reference.messageId) - 1n), limit: count + 1 })
      .catch(() => null);
    if (after && after.size) {
      picked = [...after.values()]
        .filter((m) => m.id !== message.id)
        .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
        .slice(0, count);
    }
  }
  if (!picked || !picked.length) {
    const fetched = await message.channel.messages.fetch({ before: message.id, limit: count }).catch(() => null);
    if (!fetched || !fetched.size) return card('Hier gibt es keine Nachrichten zum Aufnehmen.', COLOR_DANGER);
    picked = [...fetched.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  }

  await message.channel.sendTyping().catch(() => {});
  const png = await screenshot.render(picked, message.channel.name);
  if (!png) return card('Der Screenshot konnte nicht erstellt werden.', COLOR_DANGER);

  const media = getTextChannel(message.guild, cfg.mediaChannelId) || message.channel;
  const file = new AttachmentBuilder(png, { name: 'screenshot.png' });
  const box = new ContainerBuilder()
    .setAccentColor(COLOR)
    .addTextDisplayComponents(text(`-# Screenshot aus <#${message.channel.id}>  ·  ${picked.length} Nachrichten  ·  von <@${message.author.id}>`))
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL('attachment://screenshot.png')));
  const sent = await media.send({ flags: V2, components: [box], files: [file], allowedMentions: { parse: [] } }).catch((e) => {
    console.warn('[Screenshot]', e.message);
    return null;
  });
  if (!sent) return card(`Ich kann nicht in <#${media.id}> schreiben. Prüf meine Rechte dort.`, COLOR_DANGER);
  if (media.id === message.channel.id) return null;
  return card(`Screenshot ist in <#${media.id}>.`, COLOR_SUCCESS);
}

// ---------------- ,r @user Rolle ----------------

function findRole(guild, query) {
  const q = query.trim();
  const id = (/^<@&(\d+)>$/.exec(q) || /^(\d{15,})$/.exec(q) || [])[1];
  if (id) return guild.roles.cache.get(id) || null;
  const lower = q.toLowerCase();
  const roles = [...guild.roles.cache.values()].filter((r) => r.id !== guild.id);
  return (
    roles.find((r) => r.name.toLowerCase() === lower) ||
    (() => {
      const hits = roles.filter((r) => r.name.toLowerCase().includes(lower));
      return hits.length === 1 ? hits[0] : null;
    })()
  );
}

async function cmdRole(message, args, prefix) {
  const me = message.member;
  if (!me.permissions.has(PermissionFlagsBits.ManageRoles)) return card('Dafür brauchst du das Recht **Rollen verwalten**.', COLOR_DANGER);
  const target = message.mentions.members.first() || (await message.guild.members.fetch(args[0] || '0').catch(() => null));
  const query = args.slice(1).join(' ');
  if (!target || !query) return card(`So geht es: \`${prefix}r @user Rollenname\`\nHat die Person die Rolle schon, wird sie entfernt.`);
  const role = findRole(message.guild, query);
  if (!role) return card(`Keine eindeutige Rolle **${query.slice(0, 80)}** gefunden. Schreib den genauen Namen oder erwähne die Rolle.`, COLOR_DANGER);
  if (role.managed) return card(`**${role.name}** gehört zu einer Integration und kann nicht vergeben werden.`, COLOR_DANGER);
  const bot = message.guild.members.me;
  if (role.position >= bot.roles.highest.position) return card(`**${role.name}** steht über meiner höchsten Rolle. Zieh meine Rolle in den Servereinstellungen höher.`, COLOR_DANGER);
  if (message.guild.ownerId !== me.id && role.position >= me.roles.highest.position) return card(`**${role.name}** ist gleich hoch oder höher als deine höchste Rolle.`, COLOR_DANGER);

  const has = target.roles.cache.has(role.id);
  try {
    if (has) await target.roles.remove(role, `${message.author.tag} per ${prefix}r`);
    else await target.roles.add(role, `${message.author.tag} per ${prefix}r`);
  } catch (err) {
    return card(`Das hat nicht geklappt: ${err.message}`, COLOR_DANGER);
  }
  return card(has ? `<@${target.id}> hat die Rolle <@&${role.id}> nicht mehr.` : `<@${target.id}> hat jetzt die Rolle <@&${role.id}>.`, has ? 0x3f3f46 : COLOR_SUCCESS);
}

// ---------------- ,activity ----------------

function cmdActivity(message, args) {
  const data = store.get(message.guild.id);
  const all = /^(alle|all|gesamt)$/i.test(args[0] || '');
  const days = all ? 9999 : Math.max(1, Math.min(90, parseInt(args[0], 10) || 7));
  const keys = Object.keys(data.history || {}).sort().slice(-days);
  const sum = {};
  for (const k of keys) {
    const u = (data.history[k] || {}).u || {};
    for (const [id, n] of Object.entries(u)) sum[id] = (sum[id] || 0) + n;
  }
  const ranked = Object.entries(sum).sort((a, b) => b[1] - a[1]);
  const label = all ? 'seit Beginn der Aufzeichnung' : days === 1 ? 'heute' : `letzte ${days} Tage`;
  if (!ranked.length) return card(`### Aktivität\nNoch keine Nachrichten gezählt (${label}). Gezählt wird ab jetzt.`);
  const top = ranked.slice(0, 10);
  const max = top[0][1];
  const lines = top.map(([id, n], i) => {
    const bar = '█'.repeat(Math.max(1, Math.round((n / max) * 12)));
    return `**${i + 1}.** <@${id}>  \`${fmt(n)}\`\n-# ${bar}`;
  });
  const mine = ranked.findIndex(([id]) => id === message.author.id);
  const box = new ContainerBuilder()
    .setAccentColor(COLOR)
    .addTextDisplayComponents(text(`-# Rangliste, ${label}\n## Am aktivsten`))
    .addSeparatorComponents(sep())
    .addTextDisplayComponents(text(lines.join('\n')))
    .addSeparatorComponents(sep())
    .addTextDisplayComponents(
      text(
        `-# ${fmt(ranked.reduce((a, [, n]) => a + n, 0))} Nachrichten von ${ranked.length} Personen` +
          (mine >= 0 ? `  ·  Du bist Platz ${mine + 1} mit ${fmt(ranked[mine][1])}` : '') +
          `  ·  \`,activity 1\` \`,activity 30\` \`,activity alle\``
      )
    );
  return { flags: V2, components: [box], allowedMentions: { parse: [] } };
}

// ---------------- ,stats ----------------

async function serverStats(guild) {
  if (guild.members.cache.size < guild.memberCount && guild.memberCount <= 20000) await guild.members.fetch().catch(() => {});
  const members = guild.members.cache;
  const bots = members.filter((m) => m.user.bot).size;
  const ch = guild.channels.cache;
  const tier = { [GuildPremiumTier.None]: 0, [GuildPremiumTier.Tier1]: 1, [GuildPremiumTier.Tier2]: 2, [GuildPremiumTier.Tier3]: 3 }[guild.premiumTier] || 0;
  return {
    members: guild.memberCount,
    humans: guild.memberCount - bots,
    bots,
    boosts: guild.premiumSubscriptionCount || 0,
    boostLevel: tier,
    boosters: members.filter((m) => m.premiumSince).size,
    text: ch.filter((c) => c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement).size,
    voice: ch.filter((c) => c.type === ChannelType.GuildVoice || c.type === ChannelType.GuildStageVoice).size,
    categories: ch.filter((c) => c.type === ChannelType.GuildCategory).size,
    roles: guild.roles.cache.size - 1,
    emojis: guild.emojis.cache.size,
    stickers: guild.stickers.cache.size,
    created: guild.createdTimestamp,
    owner: guild.ownerId,
    inVoice: guild.voiceStates.cache.filter((v) => v.channelId).size,
  };
}

async function cmdStats(message) {
  const s = await serverStats(message.guild);
  const g = message.guild;
  const head = new SectionBuilder()
    .addTextDisplayComponents(text(`-# Server-Statistik\n## ${g.name}\nErstellt <t:${Math.floor(s.created / 1000)}:D>  ·  Owner <@${s.owner}>`));
  const icon = g.iconURL({ size: 128 });
  const box = new ContainerBuilder().setAccentColor(COLOR);
  if (icon) box.addSectionComponents(head.setThumbnailAccessory(new ThumbnailBuilder().setURL(icon)));
  else box.addTextDisplayComponents(text(`-# Server-Statistik\n## ${g.name}`));
  box
    .addSeparatorComponents(sep())
    .addTextDisplayComponents(
      text(
        [
          `**Mitglieder**  \`${fmt(s.members)}\`   Menschen \`${fmt(s.humans)}\`   Bots \`${fmt(s.bots)}\``,
          `**Boosts**  \`${fmt(s.boosts)}\`   Level \`${s.boostLevel}\`   Booster \`${fmt(s.boosters)}\``,
          `**Kanäle**  Text \`${s.text}\`   Sprache \`${s.voice}\`   Kategorien \`${s.categories}\``,
          `**Sonstiges**  Rollen \`${s.roles}\`   Emojis \`${s.emojis}\`   Sticker \`${s.stickers}\`   Gerade im Voice \`${s.inVoice}\``,
        ].join('\n')
      )
    );
  return { flags: V2, components: [box], allowedMentions: { parse: [] } };
}

// ---------------- ,help ----------------

function cmdHelp(prefix) {
  const p = (c) => `\`${prefix}${c}\``;
  const acts = ['kiss', 'slap', 'knuddel', 'highfive', 'pat', 'cuddle', 'poke', 'bite', 'punch', 'tickle', 'bonk', 'wave', 'dance', 'cry', 'blush', 'handhold'];
  const box = new ContainerBuilder()
    .setAccentColor(COLOR)
    .addTextDisplayComponents(text(`-# QuantomBot\n## Befehle mit ${prefix}`))
    .addSeparatorComponents(sep())
    .addTextDisplayComponents(
      text(
        [
          `${p('ss [anzahl]')}  Screenshot vom Chat, landet im Media-Kanal. Als Antwort auf eine Nachricht: ab dort.`,
          `${p('r @user Rolle')}  Rolle geben oder wieder nehmen`,
          `${p('activity [tage]')}  Wer am meisten schreibt`,
          `${p('stats')}  Server-Statistik`,
          `${p('games')}  Alle ${minigames.COUNT} Minispiele`,
        ].join('\n')
      )
    )
    .addSeparatorComponents(sep())
    .addTextDisplayComponents(
      text(`**Anime-Aktionen** mit @user\n${acts.map((a) => p(a)).join(' ')}\n-# und ${actions.names().length - acts.length} weitere, z. B. ${p('kuscheln')} ${p('streicheln')} ${p('tanzen')} ${p('yeet')} ${p('tableflip')}`)
    );
  return { flags: V2, components: [box], allowedMentions: { parse: [] } };
}

// ---------------- Router ----------------

const ALIASES = { screenshot: 'ss', role: 'r', rolle: 'r', aktivitaet: 'activity', top: 'activity', spiele: 'games', serverstats: 'stats', serverinfo: 'stats', hilfe: 'help', h: 'help', tictactoe: 'ttt', rps: 'ssp', muenze: 'coinflip', coin: 'coinflip' };

async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.webhookId || !message.content) return false;
  const cfg = store.get(message.guild.id).prefix;
  const prefix = cfg.prefix || ',';
  if (!cfg.enabled || !message.content.startsWith(prefix)) return false;
  const body = message.content.slice(prefix.length).trim();
  if (!body) return false;
  const [rawName, ...args] = body.split(/\s+/);
  let name = rawName.toLowerCase();
  name = ALIASES[name] || name;

  const reply = async (payload) => {
    if (!payload) return;
    await message.reply({ ...payload, allowedMentions: { ...(payload.allowedMentions || {}), repliedUser: false } }).catch(() => message.channel.send(payload).catch(() => {}));
  };

  try {
    switch (name) {
      case 'help':
        await reply(cmdHelp(prefix));
        return true;
      case 'ss':
        await reply(await cmdScreenshot(message, args, cfg));
        return true;
      case 'r':
        await reply(await cmdRole(message, args, prefix));
        return true;
      case 'activity':
        await reply(cmdActivity(message, args));
        return true;
      case 'stats':
        await reply(await cmdStats(message));
        return true;
      case 'games':
        await reply(minigames.list(prefix));
        return true;
    }

    if (cfg.games !== false) {
      const ctx = {
        userId: message.author.id,
        opp: message.mentions.users.first() || null,
        botId: message.client.user.id,
        send: (payload) => message.channel.send(payload),
        fail: (t) => reply(card(t, COLOR_DANGER)),
      };
      if (name === 'ttt') return games.startTtt(ctx).then(() => true);
      if (name === 'ssp') return games.startSsp(ctx).then(() => true);
      if (name === 'coinflip') return reply(games.coinCard(message.author.id)).then(() => true);
      if (minigames.COMMANDS[name]) {
        await reply(await minigames.COMMANDS[name](message, args));
        return true;
      }
    }

    if (cfg.actions !== false && actions.ACTIONS[name]) {
      const payload = await actions.run(message, name);
      if (payload) await message.channel.send(payload);
      return true;
    }
  } catch (err) {
    console.error(`[Prefix] ${prefix}${name}:`, err);
    await reply(card('Da ist etwas schiefgelaufen. Versuch es nochmal.', COLOR_DANGER));
    return true;
  }
  return false;
}

module.exports = { handleMessage, serverStats };
