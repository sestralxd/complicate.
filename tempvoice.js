// Join-to-Create: Wer den Hub-Kanal ("Create a Voice") betritt, bekommt einen eigenen
// Sprachkanal und wird hineinverschoben. Leere Kanaele werden automatisch geloescht.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  ContainerBuilder,
  MessageFlags,
  ModalBuilder,
  OverwriteType,
  PermissionFlagsBits,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const store = require('../store');
const { COLOR, COLOR_DANGER } = require('../env');

const V2 = MessageFlags.IsComponentsV2;
const EPH = V2 | MessageFlags.Ephemeral;
const HUB_NAME = 'Create a Voice';
const text = (t) => new TextDisplayBuilder().setContent(String(t).slice(0, 3900));
const box = (content, color = COLOR) => new ContainerBuilder().setAccentColor(color).addTextDisplayComponents(text(content));
const say = (content, color) => ({ flags: EPH, components: [box(content, color)] });

const busy = new Set(); // verhindert doppelte Kanaele bei schnellem Hin- und Herspringen

function data(guildId) {
  const d = store.get(guildId);
  if (!d.tempvoiceData || typeof d.tempvoiceData !== 'object') d.tempvoiceData = {};
  return d.tempvoiceData;
}

function channelName(cfg, member) {
  const name = member.displayName || member.user.username;
  return String(cfg.nameTemplate || '{username}s Voice')
    .replaceAll('{username}', name)
    .replaceAll('{user}', name)
    .slice(0, 100) || `${name}s Voice`;
}

// ---------- Steuerung im Sprachkanal-Chat ----------

function controlPanel(channel, info) {
  const everyone = channel.permissionOverwrites.cache.get(channel.guild.id);
  const locked = !!(everyone && everyone.deny.has(PermissionFlagsBits.Connect));
  const hidden = !!(everyone && everyone.deny.has(PermissionFlagsBits.ViewChannel));
  const limit = channel.userLimit ? `${channel.userLimit} Personen` : 'Kein Limit';

  return new ContainerBuilder()
    .setAccentColor(COLOR)
    .addTextDisplayComponents(
      text(`-# Dein Sprachkanal\n## ${channel.name}\nDu bist der Besitzer und kannst den Kanal hier einstellen. Er wird gelöscht, sobald niemand mehr drin ist.`)
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(
      text(
        [
          `**Besitzer**  <@${info.ownerId}>`,
          `**Zugang**  \`${locked ? 'Gesperrt' : 'Offen'}\`  ·  **Sichtbar**  \`${hidden ? 'Nein' : 'Ja'}\`  ·  **Limit**  \`${limit}\``,
        ].join('\n')
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('tv:rename').setLabel('Umbenennen').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tv:limit').setLabel('Limit').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tv:lock').setLabel(locked ? 'Entsperren' : 'Sperren').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tv:hide').setLabel(hidden ? 'Einblenden' : 'Ausblenden').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('tv:claim').setLabel('Übernehmen').setStyle(ButtonStyle.Secondary)
      )
    );
}

async function refreshPanel(channel, info) {
  if (!info.panelId) return;
  const msg = await channel.messages.fetch(info.panelId).catch(() => null);
  if (msg) await msg.edit({ flags: V2, components: [controlPanel(channel, info)], allowedMentions: { parse: [] } }).catch(() => {});
}

// ---------- Kanal anlegen / aufraeumen ----------

async function createFor(member, hub, cfg) {
  const guild = member.guild;
  const own = data(guild.id);

  // Hat die Person schon einen Kanal? Dann dorthin verschieben.
  const existing = Object.entries(own).find(([, v]) => v.ownerId === member.id);
  if (existing) {
    const ch = guild.channels.cache.get(existing[0]);
    if (ch) return member.voice.setChannel(ch).catch(() => {});
    delete own[existing[0]];
  }

  const category = guild.channels.cache.get(cfg.categoryId);
  const parent = category && category.type === ChannelType.GuildCategory ? category : hub.parent;

  // Rechte der Kategorie uebernehmen, Besitzer bekommt Verwaltungsrechte
  const overwrites = parent
    ? parent.permissionOverwrites.cache.map((o) => ({ id: o.id, type: o.type, allow: o.allow.bitfield, deny: o.deny.bitfield }))
    : [];
  overwrites.push({
    id: member.id,
    type: OverwriteType.Member,
    allow: [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.Connect,
      PermissionFlagsBits.Speak,
      PermissionFlagsBits.Stream,
      PermissionFlagsBits.MoveMembers,
      PermissionFlagsBits.MuteMembers,
      PermissionFlagsBits.DeafenMembers,
    ],
  });
  overwrites.push({
    id: guild.members.me.id,
    type: OverwriteType.Member,
    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.MoveMembers, PermissionFlagsBits.SendMessages],
  });

  const channel = await guild.channels.create({
    name: channelName(cfg, member),
    type: ChannelType.GuildVoice,
    parent: parent ? parent.id : undefined,
    userLimit: Math.max(0, Math.min(99, Number(cfg.userLimit) || 0)),
    bitrate: hub.bitrate || undefined,
    permissionOverwrites: overwrites,
    reason: `Eigener Sprachkanal fuer ${member.user.tag}`,
  });

  own[channel.id] = { ownerId: member.id, createdAt: Date.now(), panelId: null };
  store.save();

  await member.voice.setChannel(channel).catch(async () => {
    // Person ist schon wieder raus: Kanal direkt wieder entfernen
    delete own[channel.id];
    store.save();
    await channel.delete('Besitzer nicht mehr im Sprachkanal').catch(() => {});
  });
  if (!own[channel.id]) return;

  if (cfg.controlPanel !== false) {
    const msg = await channel
      .send({ flags: V2, components: [controlPanel(channel, own[channel.id])], allowedMentions: { parse: [] } })
      .catch(() => null);
    if (msg) {
      own[channel.id].panelId = msg.id;
      store.save();
    }
  }
}

async function removeIfEmpty(channel) {
  if (!channel || !channel.guild) return;
  const own = data(channel.guild.id);
  if (!own[channel.id]) return;
  if (channel.members.filter((m) => !m.user.bot).size > 0) return;
  delete own[channel.id];
  store.save();
  await channel.delete('Eigener Sprachkanal ist leer').catch(() => {});
}

async function handleVoiceState(oldState, newState) {
  const guild = newState.guild;
  const cfg = store.get(guild.id).tempvoice;

  if (oldState.channelId && oldState.channelId !== newState.channelId) {
    await removeIfEmpty(oldState.channel).catch(() => {});
  }

  if (!cfg.enabled || !cfg.hubChannelId) return;
  if (newState.channelId !== cfg.hubChannelId || oldState.channelId === newState.channelId) return;
  const member = newState.member;
  if (!member || member.user.bot || busy.has(member.id)) return;

  busy.add(member.id);
  try {
    await createFor(member, newState.channel, cfg);
  } catch (err) {
    console.warn('[Voice]', err.message);
  } finally {
    setTimeout(() => busy.delete(member.id), 3000);
  }
}

// Nach einem Neustart: leere oder geloeschte Kanaele aufraeumen
async function cleanup(client) {
  for (const guild of client.guilds.cache.values()) {
    const own = data(guild.id);
    for (const id of Object.keys(own)) {
      const ch = guild.channels.cache.get(id);
      if (!ch) {
        delete own[id];
        continue;
      }
      await removeIfEmpty(ch);
    }
  }
  store.save();
}

function handleChannelDelete(channel) {
  if (!channel.guild) return;
  const own = data(channel.guild.id);
  if (own[channel.id]) {
    delete own[channel.id];
    store.save();
  }
}

// Hub-Kanal vom Dashboard aus anlegen
async function createHub(guild) {
  const d = store.get(guild.id);
  const cfg = d.tempvoice;
  const old = guild.channels.cache.get(cfg.hubChannelId);
  if (old) return { channelId: old.id, created: false };

  const category = guild.channels.cache.get(cfg.categoryId);
  const hub = await guild.channels.create({
    name: HUB_NAME,
    type: ChannelType.GuildVoice,
    parent: category && category.type === ChannelType.GuildCategory ? category.id : undefined,
    reason: 'QuantomBot: Join-to-Create',
  });
  cfg.hubChannelId = hub.id;
  cfg.enabled = true;
  store.save();
  return { channelId: hub.id, created: true };
}

// ---------- Buttons und Eingaben ----------

async function handleInteraction(interaction) {
  const id = interaction.customId || '';
  if (!interaction.inGuild() || !(id.startsWith('tv:') || id.startsWith('tvm:'))) return false;

  const channel = interaction.channel;
  const own = data(interaction.guild.id);
  const info = channel && own[channel.id];
  if (!info) {
    await interaction.reply(say('Dieser Sprachkanal wird nicht mehr verwaltet.', COLOR_DANGER));
    return true;
  }

  const action = id.split(':')[1];
  const isOwner = info.ownerId === interaction.user.id;

  if (action === 'claim') {
    if (isOwner) {
      await interaction.reply(say('Der Kanal gehört schon dir.'));
      return true;
    }
    if (channel.members.has(info.ownerId)) {
      await interaction.reply(say(`<@${info.ownerId}> ist noch im Kanal. Übernehmen geht erst, wenn der Besitzer weg ist.`, COLOR_DANGER));
      return true;
    }
    if (!channel.members.has(interaction.user.id)) {
      await interaction.reply(say('Du musst im Sprachkanal sein, um ihn zu übernehmen.', COLOR_DANGER));
      return true;
    }
    await channel.permissionOverwrites.delete(info.ownerId).catch(() => {});
    await channel.permissionOverwrites
      .edit(interaction.user.id, { ViewChannel: true, Connect: true, Speak: true, Stream: true, MoveMembers: true, MuteMembers: true, DeafenMembers: true })
      .catch(() => {});
    info.ownerId = interaction.user.id;
    store.save();
    await interaction.reply({ ...say(`<@${interaction.user.id}> ist jetzt Besitzer dieses Kanals.`), flags: V2 });
    await refreshPanel(channel, info);
    return true;
  }

  if (!isOwner) {
    await interaction.reply(say('Nur der Besitzer kann diesen Kanal einstellen.', COLOR_DANGER));
    return true;
  }

  if (interaction.isButton()) {
    if (action === 'rename') {
      await interaction.showModal(
        new ModalBuilder()
          .setCustomId('tvm:rename')
          .setTitle('Kanal umbenennen')
          .addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder().setCustomId('name').setLabel('Neuer Name').setStyle(TextInputStyle.Short).setMaxLength(100).setValue(channel.name).setRequired(true)
            )
          )
      );
      return true;
    }
    if (action === 'limit') {
      await interaction.showModal(
        new ModalBuilder()
          .setCustomId('tvm:limit')
          .setTitle('Personen-Limit')
          .addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('limit')
                .setLabel('Maximal (0 = kein Limit, bis 99)')
                .setStyle(TextInputStyle.Short)
                .setMaxLength(2)
                .setValue(String(channel.userLimit || 0))
                .setRequired(true)
            )
          )
      );
      return true;
    }
    const everyone = interaction.guild.id;
    const current = channel.permissionOverwrites.cache.get(everyone);
    if (action === 'lock') {
      const locked = !!(current && current.deny.has(PermissionFlagsBits.Connect));
      await channel.permissionOverwrites.edit(everyone, { Connect: locked ? null : false });
    }
    if (action === 'hide') {
      const hidden = !!(current && current.deny.has(PermissionFlagsBits.ViewChannel));
      await channel.permissionOverwrites.edit(everyone, { ViewChannel: hidden ? null : false });
    }
    await interaction.update({ flags: V2, components: [controlPanel(channel, info)] }).catch(() => {});
    return true;
  }

  if (interaction.isModalSubmit()) {
    if (action === 'rename') {
      const name = interaction.fields.getTextInputValue('name').trim().slice(0, 100);
      if (!name) {
        await interaction.reply(say('Der Name darf nicht leer sein.', COLOR_DANGER));
        return true;
      }
      // Discord erlaubt nur 2 Umbenennungen pro 10 Minuten
      const ok = await Promise.race([
        channel.setName(name).then(() => true).catch(() => false),
        new Promise((r) => setTimeout(() => r('slow'), 4000)),
      ]);
      if (ok === 'slow') await interaction.reply(say('Umbenennen ist gerade begrenzt (2-mal pro 10 Minuten). Der neue Name kommt gleich.'));
      else if (!ok) await interaction.reply(say('Der Kanal konnte nicht umbenannt werden.', COLOR_DANGER));
      else await interaction.reply(say(`Kanal heißt jetzt **${name}**.`));
    }
    if (action === 'limit') {
      const n = parseInt(interaction.fields.getTextInputValue('limit'), 10);
      if (!Number.isFinite(n) || n < 0 || n > 99) {
        await interaction.reply(say('Bitte eine Zahl von 0 bis 99 eingeben.', COLOR_DANGER));
        return true;
      }
      await channel.setUserLimit(n).catch(() => {});
      await interaction.reply(say(n ? `Limit auf **${n}** gesetzt.` : 'Limit entfernt.'));
    }
    await refreshPanel(channel, info);
    return true;
  }
  return false;
}

module.exports = { handleVoiceState, handleInteraction, handleChannelDelete, cleanup, createHub };
