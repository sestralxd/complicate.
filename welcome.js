const {
  AttachmentBuilder,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
  MessageFlags,
} = require('discord.js');
const store = require('../store');
const { fillPlaceholders, parseColor, baseEmbed, getTextChannel } = require('../util');
const { renderWelcomeCard } = require('../card');

const V2 = MessageFlags.IsComponentsV2;
const ts = (ms) => Math.floor(ms / 1000);

async function sendJoinMessage(member, cfg, channel) {
  const text = fillPlaceholders(cfg.message, member);
  const card = await renderWelcomeCard({
    avatarUrl: member.user.displayAvatarURL({ extension: 'png', size: 256 }),
    username: member.displayName || member.user.username,
    serverName: member.guild.name,
    memberCount: member.guild.memberCount,
    accent: cfg.color,
  });
  const files = card ? [new AttachmentBuilder(card, { name: 'welcome.png' })] : [];
  const allowedMentions = { users: [member.id] };

  if (cfg.useEmbed) {
    const title = cfg.title ? fillPlaceholders(cfg.title, member) : '';
    const box = new ContainerBuilder()
      .setAccentColor(parseColor(cfg.color))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(((title ? `## ${title}\n` : '') + text).slice(0, 3800)));
    if (card) {
      box.addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL('attachment://welcome.png'))
      );
    }
    box
      .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `-# Mitglied #${member.guild.memberCount}  ·  Account erstellt <t:${ts(member.user.createdTimestamp)}:R>`
        )
      );
    await channel.send({ flags: V2, components: [box], files, allowedMentions });
  } else {
    await channel.send({ content: text.slice(0, 2000), files, allowedMentions });
  }
}

async function sendTest(member) {
  const cfg = store.get(member.guild.id).welcome;
  const channel = getTextChannel(member.guild, cfg.channelId);
  if (!channel) throw new Error('Bitte zuerst einen Kanal fuer die Willkommensnachricht auswaehlen und speichern.');
  await sendJoinMessage(member, cfg, channel).catch((e) => {
    throw new Error('Nachricht konnte nicht gesendet werden: ' + e.message);
  });
}

async function handleJoin(member) {
  const cfg = store.get(member.guild.id).welcome;
  if (cfg.enabled) {
    const channel = getTextChannel(member.guild, cfg.channelId);
    if (channel) await sendJoinMessage(member, cfg, channel).catch((e) => console.warn('[Welcome]', e.message));
  }

  if (cfg.dmEnabled && cfg.dmMessage && !member.user.bot) {
    const embed = baseEmbed(parseColor(cfg.color))
      .setTitle(member.guild.name.slice(0, 256))
      .setDescription(fillPlaceholders(cfg.dmMessage, member).slice(0, 4000));
    const icon = member.guild.iconURL({ size: 128 });
    if (icon) embed.setThumbnail(icon);
    await member.send({ embeds: [embed] }).catch(() => {});
  }
}

async function handleLeave(member) {
  const cfg = store.get(member.guild.id).welcome;
  if (!cfg.leaveEnabled) return;
  const channel = getTextChannel(member.guild, cfg.leaveChannelId);
  if (!channel) return;
  const text = fillPlaceholders(cfg.leaveMessage, member);
  if (cfg.useEmbed) {
    const box = new ContainerBuilder()
      .setAccentColor(0x3f3f46)
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(text.slice(0, 3800)),
            new TextDisplayBuilder().setContent(`-# Jetzt ${member.guild.memberCount} Mitglieder`)
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(member.user.displayAvatarURL({ size: 128 })))
      );
    await channel.send({ flags: V2, components: [box], allowedMentions: { parse: [] } }).catch((e) => console.warn('[Welcome]', e.message));
  } else {
    await channel.send({ content: text.slice(0, 2000), allowedMentions: { parse: [] } }).catch((e) => console.warn('[Welcome]', e.message));
  }
}

module.exports = { handleJoin, handleLeave, sendTest };
