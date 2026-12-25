const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
  AttachmentBuilder,
  MessageFlags,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const store = require('../store');
const { COLOR, COLOR_DANGER, COLOR_SUCCESS } = require('../env');
const { baseEmbed, getTextChannel, fillPlaceholders } = require('../util');

const ephemeral = { flags: MessageFlags.Ephemeral };
const V2 = MessageFlags.IsComponentsV2;
const pad = (n) => String(n).padStart(4, '0');
const ts = (ms) => Math.floor(ms / 1000);
const text = (t) => new TextDisplayBuilder().setContent(String(t).slice(0, 3900));
const sep = (divider = true, large = false) =>
  new SeparatorBuilder().setDivider(divider).setSpacing(large ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small);

// Kopf mit optionalem Bild rechts (Section braucht immer ein Bild/Button)
function head(content, imageUrl) {
  if (!imageUrl) return { kind: 'text', c: text(content) };
  return {
    kind: 'section',
    c: new SectionBuilder().addTextDisplayComponents(text(content)).setThumbnailAccessory(new ThumbnailBuilder().setURL(imageUrl)),
  };
}
function addHead(box, h) {
  if (h.kind === 'section') box.addSectionComponents(h.c);
  else box.addTextDisplayComponents(h.c);
  return box;
}

// Kurze Statusmeldung im gleichen Stil
function notice(content, color = COLOR) {
  return { flags: V2, components: [new ContainerBuilder().setAccentColor(color).addTextDisplayComponents(text(content))], allowedMentions: { parse: [] } };
}

// Rollen, die bei neuen Tickets gepingt werden.
// Eingestellt im Dashboard (pingRoles). Ist nichts eingestellt: Support-Rollen
// plus alle Rollen, deren Name Support, Admin, Owner oder Inhaber enthaelt.
const AUTO_PING = /support|admin|owner|inhaber/i;
function pingRoleIds(guild, cfg) {
  const valid = (id) => guild.roles.cache.has(id) && id !== guild.id;
  const set = new Set((cfg.pingRoles || []).filter(valid));
  if (!set.size) {
    for (const id of cfg.supportRoles) if (valid(id)) set.add(id);
    for (const role of guild.roles.cache.values()) {
      if (role.id !== guild.id && !role.managed && AUTO_PING.test(role.name)) set.add(role.id);
    }
  }
  return [...set];
}

// Team-Mitglied? Admins, Support-Rollen aus dem Dashboard oder Rollen wie Support/Admin/Owner/Inhaber.
function isStaff(member, cfg) {
  if (!member || !member.roles) return false;
  if (member.permissions && member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  const ids = new Set([...(cfg.supportRoles || []), ...(cfg.pingRoles || [])]);
  if ([...ids].some((id) => member.roles.cache.has(id))) return true;
  return member.roles.cache.some((role) => AUTO_PING.test(role.name));
}

const STATUS = {
  open: { label: 'Offen', note: 'Wartet auf das Team' },
  claimed: { label: 'In Bearbeitung', note: null },
  closed: { label: 'Geschlossen', note: null },
};

function ticketView(guild, cfg, ticket, opener, closedBy) {
  const state = closedBy ? 'closed' : ticket.claimedBy ? 'claimed' : 'open';
  const color = state === 'closed' ? 0x3f3f46 : state === 'claimed' ? COLOR_SUCCESS : COLOR;
  const box = new ContainerBuilder().setAccentColor(color);

  const name = opener ? opener.displayName || (opener.user && opener.user.username) : null;
  const intro = fillPlaceholders(cfg.welcomeMessage, opener || { id: ticket.userId, user: null, guild }) ||
    'Beschreib kurz dein Anliegen, das Team meldet sich hier.';
  addHead(
    box,
    head(
      `-# Support-Ticket${name ? ` von ${name}` : ''}\n## Ticket #${pad(ticket.number)}\n${intro}`,
      opener ? opener.displayAvatarURL({ size: 128 }) : null
    )
  );

  box.addSeparatorComponents(sep());

  const st = STATUS[state];
  const lines = [
    `**Status**  \`${st.label}\`${st.note ? `  ${st.note}` : ''}`,
    `**Erstellt von**  <@${ticket.userId}>  ·  <t:${ts(ticket.createdAt)}:R>`,
  ];
  if (ticket.claimedBy) lines.push(`**Bearbeitet von**  <@${ticket.claimedBy}>`);
  if (closedBy) lines.push(`**Geschlossen von**  <@${closedBy}>`);
  box.addTextDisplayComponents(text(lines.join('\n')));

  if (state !== 'closed') {
    box.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('qt:claim')
          .setLabel(ticket.claimedBy ? 'Übernommen' : 'Übernehmen')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(!!ticket.claimedBy),
        new ButtonBuilder().setCustomId('qt:close').setLabel('Schließen').setStyle(ButtonStyle.Danger)
      )
    );
  }

  const roles = pingRoleIds(guild, cfg);
  if (state === 'open' && roles.length) {
    box.addSeparatorComponents(sep(false));
    box.addTextDisplayComponents(text(`-# Benachrichtigt: ${roles.map((id) => `<@&${id}>`).join(' ')}`));
  }
  return box;
}

async function sendPanel(guild) {
  const cfg = store.get(guild.id).tickets;
  const channel = getTextChannel(guild, cfg.panelChannelId);
  if (!channel) throw new Error('Bitte zuerst einen Panel-Kanal auswählen und speichern.');

  const title = (cfg.panelTitle || 'Support').slice(0, 200);
  const desc = (cfg.panelDescription || 'Brauchst du Hilfe? Öffne ein Ticket und das Team meldet sich bei dir.').slice(0, 2000);

  const box = new ContainerBuilder().setAccentColor(COLOR);
  addHead(box, head(`## ${title}\n${desc}`, guild.iconURL({ size: 256 })));
  box.addSeparatorComponents(sep());
  box.addTextDisplayComponents(
    text(
      [
        '**So läuft es ab**',
        '1. Klick unten auf den Button.',
        '2. Du bekommst einen privaten Kanal, den nur du und das Team sehen.',
        '3. Schreib dort dein Anliegen, das Team antwortet dir direkt.',
      ].join('\n')
    )
  );
  box.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('qt:create')
        .setLabel((cfg.buttonLabel || 'Ticket erstellen').slice(0, 80))
        .setStyle(ButtonStyle.Primary)
    )
  );
  box.addSeparatorComponents(sep(false));
  box.addTextDisplayComponents(text(`-# ${guild.name}  ·  QuantomBot Tickets`));

  await channel.send({ flags: V2, components: [box], allowedMentions: { parse: [] } });
}

async function logTicket(guild, cfg, embed, files) {
  const channel = getTextChannel(guild, cfg.logChannelId);
  if (channel) await channel.send({ embeds: [embed], files: files || [] }).catch(() => {});
}

async function createTicket(interaction) {
  const { guild, user } = interaction;
  const data = store.get(guild.id);
  const cfg = data.tickets;

  if (!cfg.enabled) return interaction.reply({ ...notice('Das Ticketsystem ist derzeit deaktiviert.'), ...withEphemeral() });

  // Verwaiste Eintraege entfernen
  for (const id of Object.keys(cfg.open)) if (!guild.channels.cache.has(id)) delete cfg.open[id];

  const own = Object.entries(cfg.open).filter(([, t]) => t.userId === user.id);
  if (own.length >= Math.max(1, cfg.maxOpenPerUser)) {
    return interaction.reply({ ...notice(`Du hast bereits ein offenes Ticket: <#${own[0][0]}>`), ...withEphemeral() });
  }

  await interaction.deferReply(ephemeral);

  cfg.counter += 1;
  const number = cfg.counter;
  const name = `ticket-${String(number).padStart(4, '0')}`;

  const memberPerms = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.AttachFiles,
    PermissionFlagsBits.EmbedLinks,
  ];

  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: user.id, allow: memberPerms },
    {
      id: interaction.client.user.id,
      allow: [...memberPerms, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages],
    },
    ...[...new Set([...cfg.supportRoles, ...pingRoleIds(guild, cfg)])]
      .filter((id) => guild.roles.cache.has(id) && id !== guild.id)
      .map((id) => ({ id, allow: [...memberPerms, PermissionFlagsBits.ManageMessages] })),
  ];

  const category = guild.channels.cache.get(cfg.categoryId);

  let channel;
  try {
    channel = await guild.channels.create({
      name,
      type: ChannelType.GuildText,
      parent: category && category.type === ChannelType.GuildCategory ? category.id : undefined,
      topic: `Ticket von ${user.tag} (${user.id})`,
      permissionOverwrites: overwrites,
      reason: `Ticket von ${user.tag}`,
    });
  } catch (err) {
    cfg.counter -= 1;
    store.save();
    return interaction.editReply({ content: 'Das Ticket konnte nicht erstellt werden. Dem Bot fehlt vermutlich die Berechtigung "Kanäle verwalten".' });
  }

  cfg.open[channel.id] = { userId: user.id, number, createdAt: Date.now(), claimedBy: null };
  store.bump(interaction.guild.id, 'ticketsCreated');
  store.save();

  const view = ticketView(guild, cfg, cfg.open[channel.id], interaction.member);
  const roleIds = pingRoleIds(guild, cfg);
  const msg = await channel
    .send({ flags: V2, components: [view], allowedMentions: { users: [user.id], roles: roleIds } })
    .catch((e) => console.warn('[Tickets]', e.message));
  if (msg) {
    cfg.open[channel.id].messageId = msg.id;
    store.save();
  }
  // Ersteller kurz anpingen, falls der Begruessungstext ihn nicht erwaehnt
  if (!String(cfg.welcomeMessage || '').includes('{user}')) {
    await channel.send({ content: `<@${user.id}>`, allowedMentions: { users: [user.id] } })
      .then((m) => setTimeout(() => m.delete().catch(() => {}), 1500))
      .catch(() => {});
  }

  await interaction.editReply({ content: `Dein Ticket wurde erstellt: <#${channel.id}>` });

  await logTicket(
    guild,
    cfg,
    baseEmbed(COLOR_SUCCESS)
      .setTitle('Ticket erstellt')
      .addFields(
        { name: 'Ticket', value: `#${String(number).padStart(4, '0')} (<#${channel.id}>)`, inline: true },
        { name: 'Nutzer', value: `${user.tag} (${user.id})`, inline: true }
      )
  );
}

async function buildTranscript(channel) {
  const all = [];
  let before;
  for (let i = 0; i < 10; i++) {
    const batch = await channel.messages.fetch({ limit: 100, before }).catch(() => null);
    if (!batch || !batch.size) break;
    all.push(...batch.values());
    before = batch.last().id;
    if (batch.size < 100) break;
  }
  all.reverse();

  const lines = [`Transkript von #${channel.name}`, `Erstellt: ${new Date().toISOString()}`, ''];
  for (const m of all) {
    const time = new Date(m.createdTimestamp).toISOString().replace('T', ' ').slice(0, 19);
    let text = m.content || '';
    if (m.embeds.length) text += m.embeds.map((e) => ` [Embed: ${e.title || ''} ${e.description || ''}]`).join('');
    if (m.attachments.size) text += m.attachments.map((a) => ` [Anhang: ${a.url}]`).join('');
    lines.push(`[${time}] ${m.author.tag}: ${text}`);
  }
  return Buffer.from(lines.join('\n'), 'utf8');
}

function canClose(interaction, cfg, ticket) {
  return ticket.userId === interaction.user.id || isStaff(interaction.member, cfg);
}

async function askClose(interaction) {
  const cfg = store.get(interaction.guild.id).tickets;
  const ticket = cfg.open[interaction.channel.id];
  if (!ticket) return interaction.reply({ ...notice('Dies ist kein aktives Ticket.'), ...withEphemeral() });
  if (!canClose(interaction, cfg, ticket)) {
    return interaction.reply({ ...notice('Du darfst dieses Ticket nicht schließen.', COLOR_DANGER), ...withEphemeral() });
  }
  const box = new ContainerBuilder()
    .setAccentColor(COLOR_DANGER)
    .addTextDisplayComponents(
      text(`### Ticket #${pad(ticket.number)} schließen?\nDer Kanal wird danach gelöscht. Ein Transkript landet im Log-Kanal.`)
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('qt:closeconfirm').setLabel('Ja, schließen').setStyle(ButtonStyle.Danger)
      )
    );
  return interaction.reply({ flags: V2 | MessageFlags.Ephemeral, components: [box] });
}

function withEphemeral() {
  return { flags: V2 | MessageFlags.Ephemeral };
}

async function closeTicket(interaction) {
  const { guild, channel, user } = interaction;
  const cfg = store.get(guild.id).tickets;
  const ticket = cfg.open[channel.id];

  if (!ticket) return interaction.reply({ ...notice('Dies ist kein aktives Ticket.'), ...withEphemeral() });
  if (!canClose(interaction, cfg, ticket)) {
    return interaction.reply({ ...notice('Du darfst dieses Ticket nicht schließen.', COLOR_DANGER), ...withEphemeral() });
  }

  delete cfg.open[channel.id];
  store.save();

  await interaction.update({
    flags: V2,
    components: [new ContainerBuilder().setAccentColor(0x3f3f46).addTextDisplayComponents(text('Ticket wird geschlossen.'))],
  }).catch(() => {});

  // Ticket-Karte auf "Geschlossen" setzen
  if (ticket.messageId) {
    const msg = await channel.messages.fetch(ticket.messageId).catch(() => null);
    const opener = await guild.members.fetch(ticket.userId).catch(() => null);
    if (msg) await msg.edit({ flags: V2, components: [ticketView(guild, cfg, ticket, opener, user.id)] }).catch(() => {});
  }

  const del = Date.now() + 6000;
  await channel
    .send(notice(`### Ticket geschlossen\nGeschlossen von <@${user.id}>. Der Kanal wird <t:${ts(del)}:R> gelöscht.`, COLOR_DANGER))
    .catch(() => {});

  const transcript = await buildTranscript(channel);
  const file = new AttachmentBuilder(transcript, { name: `${channel.name}.txt` });

  await logTicket(
    guild,
    cfg,
    baseEmbed(COLOR_DANGER)
      .setTitle('Ticket geschlossen')
      .addFields(
        { name: 'Ticket', value: `#${pad(ticket.number)}`, inline: true },
        { name: 'Erstellt von', value: `<@${ticket.userId}>`, inline: true },
        { name: 'Geschlossen von', value: `<@${user.id}>`, inline: true },
        { name: 'Bearbeitet von', value: ticket.claimedBy ? `<@${ticket.claimedBy}>` : 'Niemand', inline: true }
      ),
    [file]
  );

  setTimeout(() => channel.delete('Ticket geschlossen').catch(() => {}), Math.max(0, del - Date.now()));
}

async function claimTicket(interaction) {
  const { guild, channel, user } = interaction;
  const cfg = store.get(guild.id).tickets;
  const ticket = cfg.open[channel.id];

  if (!ticket) return interaction.reply({ ...notice('Dies ist kein aktives Ticket.'), ...withEphemeral() });
  if (!isStaff(interaction.member, cfg)) {
    return interaction.reply({ ...notice('Nur das Support-Team kann Tickets übernehmen.', COLOR_DANGER), ...withEphemeral() });
  }
  if (ticket.claimedBy) {
    return interaction.reply({ ...notice(`Dieses Ticket wird bereits von <@${ticket.claimedBy}> bearbeitet.`), ...withEphemeral() });
  }

  ticket.claimedBy = user.id;
  store.save();

  const opener = await guild.members.fetch(ticket.userId).catch(() => null);
  await interaction.update({ flags: V2, components: [ticketView(guild, cfg, ticket, opener)] }).catch(() => {});
  await channel.send(notice(`<@${user.id}> kümmert sich jetzt um dein Anliegen.`, COLOR_SUCCESS)).catch(() => {});
}

async function handleInteraction(interaction) {
  if (!interaction.isButton() || !interaction.inGuild() || !interaction.customId.startsWith('qt:')) return;
  const action = interaction.customId.split(':')[1];
  if (action === 'create') return createTicket(interaction);
  if (action === 'close') return askClose(interaction);
  if (action === 'closeconfirm') return closeTicket(interaction);
  if (action === 'claim') return claimTicket(interaction);
}

function handleChannelDelete(channel) {
  if (!channel.guild) return;
  const cfg = store.get(channel.guild.id).tickets;
  if (cfg.open[channel.id]) {
    delete cfg.open[channel.id];
    store.save();
  }
}

module.exports = { sendPanel, handleInteraction, handleChannelDelete };
