const { EmbedBuilder } = require('discord.js');
const { getTextChannel, parseColor } = require('../util');

const isUrl = (v) => /^https:\/\/\S+$/i.test(String(v || '').trim());

async function send(guild, input) {
  const channel = getTextChannel(guild, input.channelId);
  if (!channel) throw new Error('Bitte einen Kanal auswaehlen.');

  const title = String(input.title || '').slice(0, 256);
  const description = String(input.description || '').slice(0, 4000);
  const content = String(input.content || '').slice(0, 2000);
  if (!title && !description && !content) throw new Error('Bitte mindestens Titel, Text oder Nachricht ausfuellen.');

  const payload = { allowedMentions: { parse: input.allowPings ? ['users', 'roles', 'everyone'] : [] } };
  if (content) payload.content = content;

  if (title || description) {
    const embed = new EmbedBuilder().setColor(parseColor(input.color));
    if (title) embed.setTitle(title);
    if (description) embed.setDescription(description);
    if (input.footer) embed.setFooter({ text: String(input.footer).slice(0, 2048) });
    if (isUrl(input.image)) embed.setImage(input.image.trim());
    if (isUrl(input.thumbnail)) embed.setThumbnail(input.thumbnail.trim());
    if (input.timestamp) embed.setTimestamp();
    payload.embeds = [embed];
  }

  const msg = await channel.send(payload);
  return msg.id;
}

module.exports = { send };
