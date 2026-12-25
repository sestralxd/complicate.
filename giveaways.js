const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const store = require('../store');
const { COLOR, COLOR_SUCCESS } = require('../env');
const { baseEmbed, getTextChannel } = require('../util');

const ephemeral = { flags: MessageFlags.Ephemeral };
let client = null;

function giveawayEmbed(g, ended) {
  const embed = baseEmbed(ended ? 0x3f3f46 : COLOR).setTitle(g.prize.slice(0, 256));
  const lines = [];
  if (g.description) lines.push(g.description, '');
  if (ended) {
    lines.push(g.winnerIds.length ? `Gewinner: ${g.winnerIds.map((id) => `<@${id}>`).join(', ')}` : 'Keine gueltigen Teilnehmer.');
    lines.push(`Teilnehmer: ${g.entrants.length}`);
  } else {
    lines.push(`Endet: <t:${Math.floor(g.endsAt / 1000)}:R>`);
    lines.push(`Gewinner: ${g.winners}`);
    lines.push(`Teilnehmer: ${g.entrants.length}`);
  }
  if (g.requiredRoleId) lines.push(`Benoetigte Rolle: <@&${g.requiredRoleId}>`);
  lines.push(`Veranstaltet von: <@${g.hostId}>`);
  return embed.setDescription(lines.join('\n').slice(0, 4000)).setFooter({ text: ended ? 'Beendet' : 'QuantomBot Giveaway' });
}

function row(g, ended) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`qg:${g.id}`)
      .setLabel(ended ? 'Beendet' : 'Teilnehmen')
      .setStyle(ended ? ButtonStyle.Secondary : ButtonStyle.Primary)
      .setDisabled(ended)
  );
}

async function start(guild, input, hostId) {
  const channel = getTextChannel(guild, input.channelId);
  if (!channel) throw new Error('Bitte einen Kanal auswaehlen.');
  const prize = String(input.prize || '').trim().slice(0, 200);
  if (!prize) throw new Error('Bitte einen Preis angeben.');
  const minutes = Math.floor(Number(input.durationMinutes));
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 60 * 24 * 30) throw new Error('Die Dauer muss zwischen 1 Minute und 30 Tagen liegen.');
  const winners = Math.min(Math.max(1, Math.floor(Number(input.winners) || 1)), 20);

  const g = {
    id: Math.random().toString(36).slice(2, 10),
    channelId: channel.id,
    messageId: '',
    prize,
    description: String(input.description || '').slice(0, 1000),
    winners,
    requiredRoleId: guild.roles.cache.has(input.requiredRoleId) ? input.requiredRoleId : '',
    hostId,
    endsAt: Date.now() + minutes * 60000,
    entrants: [],
    winnerIds: [],
    ended: false,
    createdAt: Date.now(),
  };
  const msg = await channel.send({ embeds: [giveawayEmbed(g, false)], components: [row(g, false)] });
  g.messageId = msg.id;
  store.get(guild.id).giveaways[g.id] = g;
  store.bump(guild.id, 'giveaways');
  return g;
}

function draw(g) {
  const pool = [...g.entrants];
  const result = [];
  while (pool.length && result.length < g.winners) {
    result.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return result;
}

async function end(guild, id, reroll = false) {
  const g = store.get(guild.id).giveaways[id];
  if (!g) throw new Error('Giveaway nicht gefunden.');
  if (g.ended && !reroll) throw new Error('Dieses Giveaway ist bereits beendet.');
  if (!g.ended && reroll) throw new Error('Neu auslosen geht erst nach dem Ende.');

  g.winnerIds = draw(g);
  g.ended = true;
  g.endsAt = Math.min(g.endsAt, Date.now());
  store.save();

  const channel = getTextChannel(guild, g.channelId);
  if (channel) {
    const msg = await channel.messages.fetch(g.messageId).catch(() => null);
    if (msg) await msg.edit({ embeds: [giveawayEmbed(g, true)], components: [row(g, true)] }).catch(() => {});
    const text = g.winnerIds.length
      ? `${reroll ? 'Neu ausgelost' : 'Das Giveaway ist beendet'}: ${g.winnerIds.map((u) => `<@${u}>`).join(', ')} ${g.winnerIds.length === 1 ? 'gewinnt' : 'gewinnen'} ${g.prize}.`
      : `Das Giveaway fuer ${g.prize} ist beendet. Es gab keine Teilnehmer.`;
    await channel
      .send({ embeds: [baseEmbed(COLOR_SUCCESS).setDescription(text)], reply: msg ? { messageReference: msg.id, failIfNotExists: false } : undefined })
      .catch(() => {});
  }
  return g;
}

function list(guildId) {
  return Object.values(store.get(guildId).giveaways)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50)
    .map((g) => ({ ...g, entrantCount: g.entrants.length, entrants: undefined }));
}

function remove(guildId, id) {
  delete store.get(guildId).giveaways[id];
  store.save();
}

async function handleInteraction(interaction) {
  if (!interaction.isButton() || !interaction.inGuild() || !interaction.customId.startsWith('qg:')) return false;
  const g = store.get(interaction.guild.id).giveaways[interaction.customId.slice(3)];
  if (!g || g.ended) {
    await interaction.reply({ content: 'Dieses Giveaway ist beendet.', ...ephemeral });
    return true;
  }
  if (g.requiredRoleId && !interaction.member.roles.cache.has(g.requiredRoleId)) {
    await interaction.reply({ content: `Fuer dieses Giveaway brauchst du die Rolle <@&${g.requiredRoleId}>.`, ...ephemeral });
    return true;
  }
  const uid = interaction.user.id;
  const joined = g.entrants.includes(uid);
  g.entrants = joined ? g.entrants.filter((u) => u !== uid) : [...g.entrants, uid];
  store.save();
  await interaction.update({ embeds: [giveawayEmbed(g, false)], components: [row(g, false)] });
  await interaction.followUp({ content: joined ? 'Du nimmst nicht mehr teil.' : 'Du nimmst jetzt teil. Viel Glueck.', ...ephemeral });
  return true;
}

// Abgelaufene Giveaways regelmaessig beenden
function startTimer(c) {
  client = c;
  setInterval(async () => {
    const now = Date.now();
    for (const guild of client.guilds.cache.values()) {
      for (const g of Object.values(store.get(guild.id).giveaways)) {
        if (!g.ended && g.endsAt <= now) await end(guild, g.id).catch((e) => console.warn('[Giveaway]', e.message));
      }
    }
  }, 15000).unref();
}

module.exports = { start, end, list, remove, handleInteraction, startTimer };
