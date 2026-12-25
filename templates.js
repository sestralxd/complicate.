// Server-Vorlagen fuer das Setup.
// Zugriff (access): view/write = 'all' | 'staff' | 'none' | ['rollenKey', ...]
//   public   -> alle sehen und schreiben
//   readonly -> alle sehen, nur Team schreibt
//   staff    -> nur Team
//   private  -> nur der Bot (Ticket-Kategorie)

const PUBLIC = { view: 'all', write: 'all' };
const READONLY = { view: 'all', write: 'staff' };
const STAFF = { view: 'staff', write: 'staff' };
const PRIVATE = { view: 'none', write: 'none' };
const only = (...keys) => ({ view: keys, write: keys });

// Berechtigungs-Sets (Namen aus PermissionFlagsBits)
const MEMBER = [
  'ViewChannel', 'SendMessages', 'SendMessagesInThreads', 'CreatePublicThreads', 'ReadMessageHistory', 'AddReactions',
  'AttachFiles', 'EmbedLinks', 'UseExternalEmojis', 'UseExternalStickers', 'UseApplicationCommands', 'ChangeNickname',
  'CreateInstantInvite', 'Connect', 'Speak', 'Stream', 'UseVAD', 'UseSoundboard',
];
const SUPPORT = [...MEMBER, 'ManageMessages', 'ManageThreads', 'MuteMembers', 'MoveMembers', 'PrioritySpeaker'];
const MODERATOR = [...SUPPORT, 'KickMembers', 'BanMembers', 'ModerateMembers', 'ManageNicknames', 'DeafenMembers', 'ViewAuditLog'];
const ADMIN = ['Administrator'];
const BOTS = [...MEMBER];

const t = (name, access, purpose) => ({ name, type: 'text', access, purpose });
const v = (name, access) => ({ name, type: 'voice', access });

// Bausteine, die jede Vorlage bekommt
function ticketCategory() {
  return { name: 'Tickets', access: PRIVATE, purpose: 'ticketCategory', channels: [] };
}
function teamCategory(extra = []) {
  return {
    name: 'Team',
    access: STAFF,
    channels: [t('team-chat', STAFF), ...extra, t('ticket-logs', STAFF, 'ticketLogs'), t('security-logs', STAFF, 'securityLogs'), v('Team-Besprechung', STAFF)],
  };
}

// Kanaele nach Groesse filtern: Eintrag mit sizes nur in diesen Groessen
function bySize(size, list) {
  return list.filter((item) => !item.sizes || item.sizes.includes(size)).map(({ sizes, ...rest }) => rest);
}

function community(size) {
  const s = (sizes, item) => ({ ...item, sizes });
  const roles = bySize(size, [
    { key: 'founder', name: 'Founder', color: '#a855f7', hoist: true, perms: ADMIN, staff: true, founder: true },
    s(['l'], { key: 'admin', name: 'Admin', color: '#ef4444', hoist: true, perms: ADMIN, staff: true }),
    { key: 'moderator', name: 'Moderator', color: '#6366f1', hoist: true, perms: MODERATOR, staff: true, support: true },
    s(['m', 'l'], { key: 'supporter', name: 'Supporter', color: '#22c55e', hoist: true, perms: SUPPORT, staff: true, support: true }),
    s(['l'], { key: 'testsupporter', name: 'Test-Supporter', color: '#4ade80', hoist: true, perms: SUPPORT, staff: true, support: true }),
    s(['m', 'l'], { key: 'vip', name: 'VIP', color: '#eab308', hoist: true, perms: MEMBER }),
    { key: 'member', name: 'Mitglied', color: '#a1a1aa', perms: MEMBER, member: true },
    { key: 'bots', name: 'Bots', color: '#52525b', perms: BOTS, bots: true },
  ]);

  const categories = [
    {
      name: 'Information',
      access: READONLY,
      channels: bySize(size, [
        t('willkommen', READONLY, 'welcome'),
        t('regeln', READONLY),
        t('ankuendigungen', READONLY),
        s(['m', 'l'], t('updates', READONLY)),
        s(['l'], t('events', READONLY)),
        s(['l'], t('partner', READONLY)),
      ]),
    },
    {
      name: 'Community',
      access: PUBLIC,
      channels: bySize(size, [
        t('allgemein', PUBLIC),
        t('medien', PUBLIC),
        s(['m', 'l'], t('memes', PUBLIC)),
        s(['m', 'l'], t('gaming', PUBLIC)),
        s(['l'], t('vorschlaege', PUBLIC)),
        s(['l'], t('umfragen', READONLY)),
        s(['l'], t('bot-befehle', PUBLIC)),
      ]),
    },
    {
      name: 'Sprachkanaele',
      access: PUBLIC,
      channels: bySize(size, [
        v('Allgemein', PUBLIC),
        s(['m', 'l'], v('Gaming 1', PUBLIC)),
        s(['m', 'l'], v('Gaming 2', PUBLIC)),
        s(['l'], v('Chill', PUBLIC)),
        s(['l'], v('Musik', PUBLIC)),
        s(['l'], v('AFK', PUBLIC)),
      ]),
    },
    { name: 'Support', access: READONLY, channels: [t('ticket-erstellen', READONLY, 'panel')] },
    ticketCategory(),
    teamCategory(size === 'l' ? [t('team-ankuendigungen', STAFF)] : []),
  ];

  const labels = { s: 'klein', m: 'mittel', l: 'gross' };
  return {
    title: `Community-Server (${labels[size]})`,
    roles,
    categories,
    tickets: {
      panelTitle: 'Support',
      panelDescription: 'Du hast eine Frage oder ein Problem? Klicke auf den Button, um ein Ticket zu erstellen. Das Team meldet sich so schnell wie moeglich.',
      buttonLabel: 'Ticket erstellen',
      welcomeMessage: 'Hallo {user}, danke fuer dein Ticket. Beschreibe dein Anliegen so genau wie moeglich.',
    },
  };
}

function shop() {
  const roles = [
    { key: 'founder', name: 'Founder', color: '#a855f7', hoist: true, perms: ADMIN, staff: true, founder: true },
    { key: 'admin', name: 'Admin', color: '#ef4444', hoist: true, perms: ADMIN, staff: true },
    { key: 'seller', name: 'Verkaeufer', color: '#f59e0b', hoist: true, perms: MODERATOR, staff: true, support: true },
    { key: 'supporter', name: 'Support', color: '#22c55e', hoist: true, perms: SUPPORT, staff: true, support: true },
    { key: 'customer', name: 'Kunde', color: '#38bdf8', hoist: true, perms: MEMBER },
    { key: 'member', name: 'Mitglied', color: '#a1a1aa', perms: MEMBER, member: true },
    { key: 'bots', name: 'Bots', color: '#52525b', perms: BOTS, bots: true },
  ];

  const products = (name, list) => ({ name, access: READONLY, channels: list.map((n) => t(n, READONLY)) });

  const categories = [
    {
      name: 'Information',
      access: READONLY,
      channels: [
        t('willkommen', READONLY, 'welcome'),
        t('regeln', READONLY),
        t('ankuendigungen', READONLY),
        t('agb', READONLY),
        t('zahlungsmethoden', READONLY),
        t('faq', READONLY),
      ],
    },
    { name: 'Shop', access: READONLY, channels: [t('preisliste', READONLY), t('angebote', READONLY), t('restock', READONLY)] },
    products('Streaming', ['netflix', 'disney-plus', 'amazon-prime', 'crunchyroll', 'youtube-premium', 'paramount-plus']),
    products('Musik', ['spotify', 'apple-music', 'deezer', 'tidal']),
    products('KI-Tools', ['chatgpt', 'claude', 'midjourney', 'gemini', 'perplexity']),
    products('Gaming', ['steam', 'valorant', 'fortnite', 'roblox', 'minecraft', 'xbox-game-pass', 'playstation', 'league-of-legends', 'ea-play']),
    products('Sonstiges', ['discord-nitro', 'software', 'vpn', 'gutscheine']),
    {
      name: 'Kaufen',
      access: READONLY,
      channels: [
        t('bestellen', READONLY, 'panel'),
        t('bewertungen', { view: 'all', write: ['customer'] }),
        t('giveaways', READONLY),
      ],
    },
    { name: 'Community', access: PUBLIC, channels: [t('allgemein', PUBLIC), v('Allgemein', PUBLIC)] },
    ticketCategory(),
    teamCategory([t('bestellungen', STAFF), t('lager', STAFF)]),
  ];

  return {
    title: 'Shop-Server',
    roles,
    categories,
    tickets: {
      panelTitle: 'Bestellen und Support',
      panelDescription: 'Du moechtest etwas kaufen oder hast eine Frage zu einer Bestellung? Erstelle ein Ticket und nenne Produkt, Laufzeit und Zahlungsmethode.',
      buttonLabel: 'Ticket erstellen',
      welcomeMessage: 'Hallo {user}, danke fuer deine Anfrage. Nenne bitte das Produkt, die gewuenschte Laufzeit und deine Zahlungsmethode. Ein Verkaeufer meldet sich gleich.',
    },
  };
}

function rpRoblox() {
  const roles = [
    { key: 'founder', name: 'Founder', color: '#a855f7', hoist: true, perms: ADMIN, staff: true, founder: true },
    { key: 'admin', name: 'Admin', color: '#ef4444', hoist: true, perms: ADMIN, staff: true },
    { key: 'moderator', name: 'Moderator', color: '#6366f1', hoist: true, perms: MODERATOR, staff: true, support: true },
    { key: 'supporter', name: 'Supporter', color: '#22c55e', hoist: true, perms: SUPPORT, staff: true, support: true },
    { key: 'police', name: 'Polizei', color: '#3b82f6', hoist: true, perms: MEMBER },
    { key: 'medic', name: 'Rettungsdienst', color: '#f43f5e', hoist: true, perms: MEMBER },
    { key: 'fire', name: 'Feuerwehr', color: '#f97316', hoist: true, perms: MEMBER },
    { key: 'member', name: 'Zivilist', color: '#a1a1aa', perms: MEMBER, member: true },
    { key: 'bots', name: 'Bots', color: '#52525b', perms: BOTS, bots: true },
  ];

  const categories = [
    {
      name: 'Information',
      access: READONLY,
      channels: [
        t('willkommen', READONLY, 'welcome'),
        t('regeln', READONLY),
        t('rp-regeln', READONLY),
        t('ankuendigungen', READONLY),
        t('spiel-link', READONLY),
        t('updates', READONLY),
        t('sessions', READONLY),
      ],
    },
    { name: 'Support und Bewerbung', access: READONLY, channels: [t('bewerbung-info', READONLY), t('ticket-erstellen', READONLY, 'panel'), v('Support-Warteraum', PUBLIC)] },
    {
      name: 'Community',
      access: PUBLIC,
      channels: [t('allgemein', PUBLIC), t('clips', PUBLIC), t('screenshots', PUBLIC), t('vorschlaege', PUBLIC), v('Allgemein', PUBLIC), v('RP 1', PUBLIC), v('RP 2', PUBLIC)],
    },
    {
      name: 'Fraktionen',
      access: STAFF,
      channels: [
        t('polizei', only('police')),
        t('rettungsdienst', only('medic')),
        t('feuerwehr', only('fire')),
        v('Polizei-Funk', only('police')),
        v('Rettungsdienst-Funk', only('medic')),
        v('Feuerwehr-Funk', only('fire')),
      ],
    },
    ticketCategory(),
    teamCategory([t('bewerbungen', STAFF)]),
  ];

  return {
    title: 'Roblox-RP-Server',
    roles,
    categories,
    tickets: {
      panelTitle: 'Support und Bewerbungen',
      panelDescription: 'Du brauchst Hilfe, moechtest dich fuer eine Fraktion bewerben oder einen Spieler melden? Erstelle ein Ticket.',
      buttonLabel: 'Ticket erstellen',
      welcomeMessage: 'Hallo {user}, schreib bitte, ob es um Support, eine Bewerbung oder eine Meldung geht. Bei Meldungen gerne mit Clip oder Screenshot.',
    },
  };
}

function rpFivem() {
  const roles = [
    { key: 'founder', name: 'Projektleitung', color: '#a855f7', hoist: true, perms: ADMIN, staff: true, founder: true },
    { key: 'admin', name: 'Admin', color: '#ef4444', hoist: true, perms: ADMIN, staff: true },
    { key: 'moderator', name: 'Moderator', color: '#6366f1', hoist: true, perms: MODERATOR, staff: true, support: true },
    { key: 'supporter', name: 'Supporter', color: '#22c55e', hoist: true, perms: SUPPORT, staff: true, support: true },
    { key: 'lspd', name: 'LSPD', color: '#3b82f6', hoist: true, perms: MEMBER },
    { key: 'ems', name: 'EMS', color: '#f43f5e', hoist: true, perms: MEMBER },
    { key: 'mechanic', name: 'Mechaniker', color: '#f97316', hoist: true, perms: MEMBER },
    { key: 'justice', name: 'Justiz', color: '#eab308', hoist: true, perms: MEMBER },
    { key: 'whitelisted', name: 'Whitelisted', color: '#10b981', perms: MEMBER },
    { key: 'member', name: 'Einreise', color: '#a1a1aa', perms: MEMBER, member: true },
    { key: 'bots', name: 'Bots', color: '#52525b', perms: BOTS, bots: true },
  ];

  const WL = only('whitelisted');

  const categories = [
    {
      name: 'Information',
      access: READONLY,
      channels: [
        t('willkommen', READONLY, 'welcome'),
        t('regeln', READONLY),
        t('rp-regelwerk', READONLY),
        t('ankuendigungen', READONLY),
        t('changelog', READONLY),
        t('server-status', READONLY),
      ],
    },
    {
      name: 'Einreise',
      access: READONLY,
      channels: [t('whitelist-info', READONLY), t('ticket-erstellen', READONLY, 'panel'), v('Whitelist-Warteraum', PUBLIC)],
    },
    {
      name: 'Los Santos',
      access: WL,
      channels: [t('connect', { view: ['whitelisted'], write: 'staff' }), t('allgemein-rp', WL), t('marktplatz', WL), t('fahrzeuge', WL), t('clips', WL), v('Stadt 1', WL), v('Stadt 2', WL)],
    },
    {
      name: 'Fraktionen',
      access: STAFF,
      channels: [
        t('lspd', only('lspd')),
        t('ems', only('ems')),
        t('mechaniker', only('mechanic')),
        t('justiz', only('justice')),
        v('LSPD-Funk', only('lspd')),
        v('EMS-Funk', only('ems')),
      ],
    },
    {
      name: 'Community',
      access: PUBLIC,
      channels: [t('allgemein', PUBLIC), t('vorschlaege', PUBLIC), t('bug-reports', PUBLIC), v('Allgemein', PUBLIC), v('Support-Warteraum', PUBLIC)],
    },
    ticketCategory(),
    teamCategory([t('whitelist-anfragen', STAFF), t('fraktions-verwaltung', STAFF)]),
  ];

  return {
    title: 'FiveM-RP-Server',
    roles,
    categories,
    tickets: {
      panelTitle: 'Support und Whitelist',
      panelDescription: 'Du moechtest auf die Whitelist, brauchst Support oder willst einen Spieler melden? Erstelle ein Ticket.',
      buttonLabel: 'Ticket erstellen',
      welcomeMessage: 'Hallo {user}, schreib bitte, ob es um die Whitelist, Support oder eine Meldung geht. Fuer die Whitelist nenne Alter, RP-Erfahrung und eine kurze Charaktergeschichte.',
    },
  };
}

function getPlan(type, variant) {
  if (type === 'community') return community(['s', 'm', 'l'].includes(variant) ? variant : 'm');
  if (type === 'shop') return shop();
  if (type === 'rp') return variant === 'fivem' ? rpFivem() : rpRoblox();
  throw new Error('Unbekannte Server-Art.');
}

function summarize(plan) {
  const accessLabel = (a, roleNames) => {
    if (a.view === 'none') return 'privat';
    if (a.view === 'staff') return 'nur Team';
    if (Array.isArray(a.view)) return 'nur ' + a.view.map((k) => roleNames[k] || k).join(', ');
    if (a.write === 'staff') return 'nur lesen';
    if (Array.isArray(a.write)) return 'schreiben: ' + a.write.map((k) => roleNames[k] || k).join(', ');
    return 'offen';
  };
  const roleNames = Object.fromEntries(plan.roles.map((r) => [r.key, r.name]));
  return {
    title: plan.title,
    roles: plan.roles.map((r) => ({ name: r.name, color: r.color, perms: r.perms.includes('Administrator') ? 'Administrator' : r.perms === MODERATOR ? 'Moderation' : r.perms === SUPPORT ? 'Support' : 'Standard' })),
    categories: plan.categories.map((c) => ({
      name: c.name,
      access: accessLabel(c.access, roleNames),
      channels: c.channels.map((ch) => ({ name: ch.name, type: ch.type, access: accessLabel(ch.access, roleNames) })),
    })),
  };
}

const PRESETS = { none: [], member: MEMBER, support: SUPPORT, moderator: MODERATOR, admin: ADMIN };

module.exports = { getPlan, summarize, PRESETS };
