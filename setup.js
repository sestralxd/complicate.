// Server-Setup: erstellt Rollen, Kategorien und Kanaele und verknuepft die Module
const { ChannelType, PermissionFlagsBits } = require('discord.js');
const store = require('../store');
const tickets = require('./tickets');
const templates = require('./templates');

const P = PermissionFlagsBits;

function findRole(guild, name) {
  return guild.roles.cache.find((r) => r.name.toLowerCase() === name.toLowerCase());
}

function findChannel(guild, name, type, parentId) {
  return guild.channels.cache.find(
    (c) => c.name.toLowerCase() === name.toLowerCase() && c.type === type && (parentId === undefined || c.parentId === parentId)
  );
}

function hexToInt(hex) {
  const n = parseInt(String(hex || '').replace('#', ''), 16);
  return Number.isFinite(n) ? n : 0;
}

// Rechte, die der Bot vergeben darf (ohne Administrator nur die eigenen)
function grantable(me, names) {
  const bits = names.map((n) => P[n]).filter((b) => b !== undefined);
  if (me.permissions.has(P.Administrator)) return { allowed: bits, missing: [] };
  const allowed = bits.filter((b) => me.permissions.has(b));
  const missing = names.filter((n) => P[n] !== undefined && !me.permissions.has(P[n]));
  return { allowed, missing };
}

const VIEW = [P.ViewChannel, P.ReadMessageHistory, P.Connect];
const WRITE = [P.SendMessages, P.SendMessagesInThreads, P.AddReactions, P.AttachFiles, P.EmbedLinks, P.Speak, P.Stream];
const BOT = [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.ManageChannels, P.ManageMessages, P.EmbedLinks, P.AttachFiles, P.Connect];

function buildOverwrites(guild, access, roleMap, staffIds) {
  const everyone = guild.roles.everyone.id;
  const list = [{ id: guild.members.me.id, allow: BOT }];
  const resolve = (keys) => keys.map((k) => roleMap[k]).filter(Boolean).map((r) => r.id);

  if (access.view === 'all') {
    if (access.write !== 'all') list.push({ id: everyone, deny: [P.SendMessages, P.SendMessagesInThreads, P.CreatePublicThreads, P.Speak] });
  } else {
    list.push({ id: everyone, deny: [P.ViewChannel, P.Connect] });
    if (Array.isArray(access.view)) for (const id of resolve(access.view)) list.push({ id, allow: [...VIEW] });
  }

  if (Array.isArray(access.write)) {
    for (const id of resolve(access.write)) {
      const existing = list.find((o) => o.id === id);
      if (existing) existing.allow.push(...WRITE);
      else list.push({ id, allow: [...WRITE] });
    }
  }

  if (access.view !== 'none') {
    for (const id of staffIds) if (!list.find((o) => o.id === id)) list.push({ id, allow: [...VIEW, ...WRITE] });
  }
  return list;
}

async function runTemplate(guild, opts) {
  const plan = templates.getPlan(opts.type, opts.variant);
  const report = { title: plan.title, created: [], existing: [], errors: [], missingPerms: [] };
  const me = guild.members.me;
  const roleMap = {};

  const step = async (label, fn) => {
    try {
      return await fn();
    } catch (err) {
      report.errors.push(`${label}: ${err.message}`);
      return null;
    }
  };

  // 1. Rollen mit Berechtigungen (von oben nach unten, neue Rollen landen jeweils darunter)
  for (const def of plan.roles) {
    const { allowed, missing } = grantable(me, def.perms);
    if (missing.length) report.missingPerms.push(`${def.name}: ${missing.join(', ')}`);
    roleMap[def.key] = await step(`Rolle ${def.name}`, async () => {
      const existing = findRole(guild, def.name);
      if (existing) {
        report.existing.push(`Rolle ${def.name}`);
        if (opts.updatePerms && existing.editable) await existing.setPermissions(allowed, 'QuantomBot Server-Setup');
        return existing;
      }
      const role = await guild.roles.create({
        name: def.name,
        color: hexToInt(def.color),
        hoist: !!def.hoist,
        mentionable: false,
        permissions: allowed,
        reason: 'QuantomBot Server-Setup',
      });
      report.created.push(`Rolle ${def.name}`);
      return role;
    });
  }

  const staffIds = plan.roles.filter((d) => d.staff && roleMap[d.key]).map((d) => roleMap[d.key].id);

  // 2. Kategorien und Kanaele mit Zugriffsrechten
  const purposes = {};
  for (const cat of plan.categories) {
    const catOverwrites = buildOverwrites(guild, cat.access, roleMap, staffIds);
    const category = await step(`Kategorie ${cat.name}`, async () => {
      const existing = findChannel(guild, cat.name, ChannelType.GuildCategory);
      if (existing) {
        report.existing.push(`Kategorie ${cat.name}`);
        if (opts.updatePerms) await existing.permissionOverwrites.set(catOverwrites, 'QuantomBot Server-Setup');
        return existing;
      }
      const created = await guild.channels.create({ name: cat.name, type: ChannelType.GuildCategory, permissionOverwrites: catOverwrites, reason: 'QuantomBot Server-Setup' });
      report.created.push(`Kategorie ${cat.name}`);
      return created;
    });
    if (!category) continue;
    if (cat.purpose) purposes[cat.purpose] = category;

    for (const def of cat.channels) {
      const type = def.type === 'voice' ? ChannelType.GuildVoice : ChannelType.GuildText;
      const overwrites = buildOverwrites(guild, def.access, roleMap, staffIds);
      const channel = await step(`Kanal ${def.name}`, async () => {
        const existing = findChannel(guild, def.name, type, category.id);
        if (existing) {
          report.existing.push(`Kanal ${def.name}`);
          if (opts.updatePerms) await existing.permissionOverwrites.set(overwrites, 'QuantomBot Server-Setup');
          return existing;
        }
        const created = await guild.channels.create({ name: def.name, type, parent: category.id, permissionOverwrites: overwrites, reason: 'QuantomBot Server-Setup' });
        report.created.push(`Kanal ${def.name}`);
        return created;
      });
      if (channel && def.purpose) purposes[def.purpose] = channel;
    }
  }

  // 3. Module verknuepfen
  if (opts.configure) {
    const cfg = store.get(guild.id);
    const keyOf = (flag) => plan.roles.filter((d) => d[flag] && roleMap[d.key]).map((d) => roleMap[d.key].id);

    if (purposes.welcome) {
      store.updateModule(guild.id, 'welcome', { ...cfg.welcome, enabled: true, channelId: purposes.welcome.id, leaveEnabled: true, leaveChannelId: purposes.welcome.id });
    }
    const memberRoles = keyOf('member');
    const botRoles = keyOf('bots');
    if (memberRoles.length || botRoles.length) {
      store.updateModule(guild.id, 'autorole', { ...cfg.autorole, enabled: true, roles: memberRoles, botRoles });
    }
    store.updateModule(guild.id, 'tickets', {
      ...cfg.tickets,
      ...plan.tickets,
      enabled: true,
      panelChannelId: purposes.panel ? purposes.panel.id : cfg.tickets.panelChannelId,
      categoryId: purposes.ticketCategory ? purposes.ticketCategory.id : cfg.tickets.categoryId,
      logChannelId: purposes.ticketLogs ? purposes.ticketLogs.id : cfg.tickets.logChannelId,
      supportRoles: keyOf('support'),
    });
    store.updateModule(guild.id, 'security', {
      ...cfg.security,
      logChannelId: purposes.securityLogs ? purposes.securityLogs.id : cfg.security.logChannelId,
      founderRoles: [...keyOf('founder'), ...cfg.security.founderRoles],
    });
  }

  if (opts.sendPanel && purposes.panel) {
    await step('Ticket-Panel', () => tickets.sendPanel(guild));
  }

  return report;
}

async function createChannel(guild, input) {
  const typeMap = { text: ChannelType.GuildText, voice: ChannelType.GuildVoice, category: ChannelType.GuildCategory };
  const type = typeMap[input.type];
  if (type === undefined) throw new Error('Unbekannter Kanaltyp.');
  const name = String(input.name || '').trim().slice(0, 100);
  if (!name) throw new Error('Bitte einen Namen angeben.');

  const me = guild.members.me;
  const overwrites = [];
  const roleIds = (Array.isArray(input.roles) ? input.roles : []).filter((id) => guild.roles.cache.has(id));

  if (input.private) {
    overwrites.push({ id: guild.roles.everyone.id, deny: [P.ViewChannel] });
    overwrites.push({ id: me.id, allow: [P.ViewChannel, P.SendMessages, P.ManageChannels, P.Connect] });
    for (const id of roleIds) overwrites.push({ id, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.Connect, P.Speak] });
  }
  if (input.readOnly && type === ChannelType.GuildText) {
    const base = overwrites.find((o) => o.id === guild.roles.everyone.id);
    if (base) base.deny.push(P.SendMessages);
    else overwrites.push({ id: guild.roles.everyone.id, deny: [P.SendMessages] });
    if (!overwrites.find((o) => o.id === me.id)) overwrites.push({ id: me.id, allow: [P.ViewChannel, P.SendMessages] });
  }

  const parent = guild.channels.cache.get(input.parentId);
  return guild.channels.create({
    name,
    type,
    parent: type !== ChannelType.GuildCategory && parent && parent.type === ChannelType.GuildCategory ? parent.id : undefined,
    permissionOverwrites: overwrites,
    reason: 'QuantomBot Dashboard',
  });
}

async function createRole(guild, input) {
  const name = String(input.name || '').trim().slice(0, 100);
  if (!name) throw new Error('Bitte einen Namen angeben.');
  const preset = templates.PRESETS[input.preset] ? input.preset : 'member';
  const { allowed } = grantable(guild.members.me, templates.PRESETS[preset]);
  return guild.roles.create({
    name,
    color: hexToInt(input.color),
    hoist: !!input.hoist,
    mentionable: !!input.mentionable,
    permissions: allowed,
    reason: 'QuantomBot Dashboard',
  });
}

module.exports = { runTemplate, createChannel, createRole, preview: (type, variant) => templates.summarize(templates.getPlan(type, variant)) };
