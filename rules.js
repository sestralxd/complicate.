// Regeln aus dem Dashboard in einen Kanal senden
const { ContainerBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize, TextDisplayBuilder } = require('discord.js');
const store = require('../store');
const { COLOR } = require('../env');
const { getTextChannel } = require('../util');

const text = (t) => new TextDisplayBuilder().setContent(String(t).slice(0, 3900));
const sep = () => new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small);

function build(guild, cfg) {
  const items = (cfg.items || []).map((s) => String(s).trim()).filter(Boolean);
  const box = new ContainerBuilder()
    .setAccentColor(COLOR)
    .addTextDisplayComponents(text(`-# ${guild.name}\n# ${cfg.title || 'Regeln'}${cfg.intro ? `\n${cfg.intro}` : ''}`));
  if (items.length) {
    box.addSeparatorComponents(sep());
    // Lange Listen auf mehrere Textbloecke verteilen (Limit pro Block)
    let chunk = '';
    items.forEach((r, i) => {
      const line = `**${i + 1}.** ${r}\n`;
      if ((chunk + line).length > 3800) {
        box.addTextDisplayComponents(text(chunk));
        chunk = '';
      }
      chunk += line;
    });
    if (chunk) box.addTextDisplayComponents(text(chunk));
  }
  if (cfg.footer) box.addSeparatorComponents(sep()).addTextDisplayComponents(text(`-# ${cfg.footer}`));
  return box;
}

async function send(guild) {
  const cfg = store.get(guild.id).rules;
  const channel = getTextChannel(guild, cfg.channelId);
  if (!channel) throw new Error('Bitte zuerst einen Kanal für die Regeln auswählen und speichern.');
  if (!(cfg.items || []).some((s) => String(s).trim())) throw new Error('Trag mindestens eine Regel ein.');
  await channel.send({ flags: MessageFlags.IsComponentsV2, components: [build(guild, cfg)], allowedMentions: { parse: [] } });
  return { channelId: channel.id };
}

module.exports = { send };
