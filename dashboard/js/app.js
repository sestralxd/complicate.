(function () {
  'use strict';

  var API = (window.QUANTOM_CONFIG.API_URL || '').replace(/\/+$/, '');

  // Token aus der Weiterleitung uebernehmen
  var match = location.hash.match(/token=([a-f0-9]+)/);
  if (match) {
    localStorage.setItem('qb_token', match[1]);
    history.replaceState(null, '', location.pathname);
  }
  var TOKEN = localStorage.getItem('qb_token');
  if (!TOKEN) {
    location.href = 'index.html';
    return;
  }

  // ---------- Helfer ----------
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(o) { return o === undefined ? {} : JSON.parse(JSON.stringify(o)); }
  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function setPath(obj, path, value) {
    var keys = path.split('.');
    var last = keys.pop();
    var target = keys.reduce(function (o, k) { return (o[k] = o[k] || {}); }, obj);
    target[last] = value;
  }
  function initials(name) {
    return String(name || '?').split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
  }
  function avatar(url, name, cls) {
    return '<div class="avatar ' + (cls || '') + '">' + (url ? '<img src="' + esc(url) + '" alt="">' : esc(initials(name))) + '</div>';
  }

  function api(path, opts) {
    opts = opts || {};
    return fetch(API + path, {
      method: opts.method || 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    }).then(function (res) {
      if (res.status === 401) {
        localStorage.removeItem('qb_token');
        location.href = 'index.html?error=session';
        throw new Error('Sitzung abgelaufen');
      }
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new Error(data.error || 'Fehler ' + res.status);
        return data;
      });
    });
  }

  function toast(text, type) {
    var el = document.createElement('div');
    el.className = 'toast glass ' + (type || '');
    el.textContent = text;
    $('#toast-root').appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 3200);
    setTimeout(function () { el.remove(); }, 3600);
  }

  // ---------- Icons ----------
  var ICON = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
    welcome: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/>',
    autorole: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/>',
    tickets: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    security: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    swap: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    commands: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
    setup: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    bot: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>',
    verify: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    botvoice: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    prefix: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
    rules: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    activitycheck: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    counting: '<line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/>',
    tempvoice: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>',
    buttonroles: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="16" cy="12" r="2.5"/>',
    levels: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
    giveaways: '<polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>',
    embed: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>',
    logs: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    warns: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    automod: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/>',
    autoresponder: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><polyline points="9 12 11 14 15 10"/>',
    birthdays: '<path d="M4 21h16v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c2 0 2-1.5 4-1.5S10 16 12 16s2-1.5 4-1.5 2 1.5 4 1.5"/><line x1="12" y1="7" x2="12" y2="11"/><path d="M12 3c.8 1 1 1.8 0 3-1-1.2-.8-2 0-3z"/>',
    counters: '<line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/>',
    reminders: '<circle cx="12" cy="13" r="8"/><polyline points="12 9 12 13 14.5 15"/><line x1="5" y1="3" x2="2" y2="6"/><line x1="19" y1="3" x2="22" y2="6"/>',
    stats: '<line x1="4" y1="20" x2="20" y2="20"/><rect x="5" y="11" width="3" height="9"/><rect x="10.5" y="6" width="3" height="14"/><rect x="16" y="13" width="3" height="7"/>',
    polls: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="9" x2="15" y2="9"/><line x1="7" y1="13" x2="12" y2="13"/><line x1="7" y1="17" x2="17" y2="17"/>',
    appearance: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.5-1.5 0-.9-.7-1.3-.7-2.2 0-.8.7-1.3 1.5-1.3H17a4 4 0 0 0 4-4c0-5-4-9-9-9z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-8 8"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4"/>',
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON[name] + '</svg>';
  }

  // ---------- Modul-Definitionen ----------
  var ACTIONS = [
    { value: 'kick', label: 'Kicken' },
    { value: 'ban', label: 'Bannen' },
    { value: 'timeout', label: 'Timeout (60 Minuten)' },
  ];

  var SECTIONS = {
    welcome: {
      title: 'Willkommen',
      desc: 'Begruesse neue Mitglieder und verabschiede Mitglieder, die den Server verlassen.',
      groups: [
        {
          title: 'Beitrittsnachricht',
          desc: 'Wird gesendet, sobald jemand dem Server beitritt. Mit Testnachricht siehst du sie sofort mit dir als neuem Mitglied.',
          action: { id: 'test-welcome', label: 'Testnachricht senden' },
          fields: [
            { type: 'toggle', path: 'enabled', label: 'Willkommensnachricht aktivieren', full: true },
            { type: 'channel', path: 'channelId', label: 'Kanal' },
            { type: 'text', path: 'title', label: 'Titel' },
            { type: 'textarea', path: 'message', label: 'Nachricht', full: true, hint: 'Platzhalter: <code>{user}</code> <code>{username}</code> <code>{server}</code> <code>{memberCount}</code>' },
            { type: 'toggle', path: 'useEmbed', label: 'Als Karte mit Willkommensbild senden' },
            { type: 'color', path: 'color', label: 'Akzentfarbe' },
          ],
        },
        {
          title: 'Private Nachricht',
          desc: 'Optional eine Direktnachricht an das neue Mitglied.',
          fields: [
            { type: 'toggle', path: 'dmEnabled', label: 'DM an neue Mitglieder senden', full: true },
            { type: 'textarea', path: 'dmMessage', label: 'DM-Nachricht', full: true },
          ],
        },
        {
          title: 'Verlassen-Nachricht',
          fields: [
            { type: 'toggle', path: 'leaveEnabled', label: 'Verlassen-Nachricht aktivieren', full: true },
            { type: 'channel', path: 'leaveChannelId', label: 'Kanal' },
            { type: 'textarea', path: 'leaveMessage', label: 'Nachricht', full: true, hint: 'Platzhalter: <code>{username}</code> <code>{server}</code> <code>{memberCount}</code>' },
          ],
        },
      ],
    },
    autorole: {
      title: 'Auto-Rollen',
      desc: 'Rollen, die beim Beitritt automatisch vergeben werden.',
      groups: [
        {
          title: 'Automatische Rollen',
          desc: 'Ausgegraute Rollen liegen ueber der Bot-Rolle und koennen nicht vergeben werden. Ziehe die QuantomBot-Rolle in den Servereinstellungen nach oben.',
          fields: [
            { type: 'toggle', path: 'enabled', label: 'Auto-Rollen aktivieren', full: true },
            { type: 'roles', path: 'roles', label: 'Rollen fuer neue Mitglieder', full: true, assignableOnly: true },
            { type: 'roles', path: 'botRoles', label: 'Rollen fuer neue Bots', full: true, assignableOnly: true },
            { type: 'number', path: 'delaySeconds', label: 'Verzoegerung in Sekunden', hint: '0 = sofort' },
          ],
        },
      ],
    },
    tickets: {
      title: 'Tickets',
      desc: 'Support-Tickets mit eigenem Kanal pro Anfrage.',
      groups: [
        {
          title: 'Allgemein',
          fields: [
            { type: 'toggle', path: 'enabled', label: 'Ticketsystem aktivieren', full: true },
            { type: 'channel', path: 'panelChannelId', label: 'Panel-Kanal', hint: 'Hier wird die Nachricht mit dem Button gepostet.' },
            { type: 'category', path: 'categoryId', label: 'Kategorie fuer Tickets' },
            { type: 'channel', path: 'logChannelId', label: 'Log-Kanal', hint: 'Erhaelt Protokolle und Transkripte.' },
            { type: 'number', path: 'maxOpenPerUser', label: 'Max. offene Tickets pro Nutzer' },
            { type: 'roles', path: 'supportRoles', label: 'Support-Rollen', full: true, hint: 'Diese Rollen sehen alle Tickets und koennen sie uebernehmen und schliessen.' },
            { type: 'roles', path: 'pingRoles', label: 'Bei neuem Ticket pingen', full: true, hint: 'Leer lassen: Support-Rollen und alle Rollen mit Support, Admin, Owner oder Inhaber im Namen werden gepingt. Gepingte Rollen sehen das Ticket auch.' },
          ],
        },
        {
          title: 'Panel',
          desc: 'Erst speichern, dann Panel senden.',
          action: { id: 'send-panel', label: 'Panel senden' },
          fields: [
            { type: 'text', path: 'panelTitle', label: 'Titel' },
            { type: 'text', path: 'buttonLabel', label: 'Button-Text' },
            { type: 'textarea', path: 'panelDescription', label: 'Beschreibung', full: true },
          ],
        },
        {
          title: 'Nachricht im Ticket',
          fields: [
            { type: 'textarea', path: 'welcomeMessage', label: 'Begruessung im Ticket', full: true, hint: 'Platzhalter: <code>{user}</code> <code>{username}</code> <code>{server}</code>' },
          ],
        },
      ],
    },
    security: {
      title: 'Sicherheit',
      desc: 'Schutz vor Links, Spam, Massen-Erwaehnungen und Raids.',
      groups: [
        {
          title: 'Allgemein',
          fields: [
            { type: 'channel', path: 'logChannelId', label: 'Sicherheits-Log' },
            { type: 'roles', path: 'founderRoles', label: 'Founder-Rollen', full: true, hint: 'Der Server-Owner, die OWNER_IDS aus der .env und diese Rollen sind von allen Filtern ausgenommen und duerfen Links senden.' },
          ],
        },
        {
          title: 'Anti-Link',
          desc: 'Loescht Nachrichten mit Links und Discord-Einladungen.',
          fields: [
            { type: 'toggle', path: 'antiLink.enabled', label: 'Anti-Link aktivieren', full: true },
            { type: 'toggle', path: 'antiLink.warn', label: 'Kurze Warnung im Kanal anzeigen', full: true },
            { type: 'number', path: 'antiLink.timeoutMinutes', label: 'Timeout in Minuten', hint: '0 = nur loeschen' },
            { type: 'list', path: 'antiLink.allowedDomains', label: 'Erlaubte Domains', hint: 'Eine Domain pro Zeile, z. B. tenor.com fuer GIFs. Leer = keine Links erlaubt.' },
          ],
        },
        {
          title: 'Anti-Spam',
          fields: [
            { type: 'toggle', path: 'antiSpam.enabled', label: 'Anti-Spam aktivieren', full: true },
            { type: 'number', path: 'antiSpam.maxMessages', label: 'Max. Nachrichten' },
            { type: 'number', path: 'antiSpam.intervalSeconds', label: 'Zeitraum in Sekunden' },
            { type: 'number', path: 'antiSpam.timeoutMinutes', label: 'Timeout in Minuten' },
          ],
        },
        {
          title: 'Anti-Mention',
          fields: [
            { type: 'toggle', path: 'antiMention.enabled', label: 'Anti-Mention aktivieren', full: true },
            { type: 'number', path: 'antiMention.maxMentions', label: 'Max. Erwaehnungen pro Nachricht' },
            { type: 'number', path: 'antiMention.timeoutMinutes', label: 'Timeout in Minuten' },
          ],
        },
        {
          title: 'Anti-Raid',
          desc: 'Greift, wenn sehr viele Nutzer in kurzer Zeit beitreten.',
          fields: [
            { type: 'toggle', path: 'antiRaid.enabled', label: 'Anti-Raid aktivieren', full: true },
            { type: 'number', path: 'antiRaid.joinThreshold', label: 'Max. Beitritte' },
            { type: 'number', path: 'antiRaid.intervalSeconds', label: 'Zeitraum in Sekunden' },
            { type: 'select', path: 'antiRaid.action', label: 'Massnahme', options: ACTIONS },
          ],
        },
        {
          title: 'Account-Alter',
          desc: 'Blockiert sehr neue Discord-Accounts.',
          fields: [
            { type: 'toggle', path: 'accountAge.enabled', label: 'Mindestalter aktivieren', full: true },
            { type: 'number', path: 'accountAge.minDays', label: 'Mindestalter in Tagen' },
            { type: 'select', path: 'accountAge.action', label: 'Massnahme', options: ACTIONS },
          ],
        },
      ],
    },
  };

  SECTIONS.commands = {
    title: 'Befehle',
    desc: 'Lege fest, welche Slash-Befehle auf diesem Server funktionieren. Wer welchen Befehl sieht, steuerst du zusaetzlich in Discord unter Servereinstellungen > Integrationen.',
    groups: [
      {
        title: 'Moderation',
        fields: [
          { type: 'toggle', path: 'clear', label: '/clear', hint: 'Loescht bis zu 100 Nachrichten. Benoetigt "Nachrichten verwalten".', full: true },
          { type: 'toggle', path: 'kick', label: '/kick', hint: 'Kickt ein Mitglied. Benoetigt "Mitglieder kicken".', full: true },
          { type: 'toggle', path: 'ban', label: '/ban', hint: 'Bannt ein Mitglied. Benoetigt "Mitglieder bannen".', full: true },
          { type: 'toggle', path: 'timeout', label: '/timeout', hint: 'Schaltet ein Mitglied stumm. Benoetigt "Mitglieder moderieren".', full: true },
          { type: 'toggle', path: 'untimeout', label: '/untimeout', hint: 'Hebt einen Timeout auf.', full: true },
        ],
      },
      {
        title: 'Informationen',
        fields: [
          { type: 'toggle', path: 'userinfo', label: '/userinfo', hint: 'Zeigt Infos zu einem Nutzer.', full: true },
          { type: 'toggle', path: 'serverinfo', label: '/serverinfo', hint: 'Zeigt Infos zum Server.', full: true },
        ],
      },
    ],
  };

  SECTIONS.bot = {
    title: 'Bot-Einstellungen',
    desc: 'Gilt fuer den Bot auf allen Servern. Nur fuer Bot-Owner aus OWNER_IDS.',
    groups: [
      {
        title: 'Status',
        fields: [
          { type: 'select', path: 'status', label: 'Online-Status', options: [
            { value: 'online', label: 'Online' },
            { value: 'idle', label: 'Abwesend' },
            { value: 'dnd', label: 'Bitte nicht stoeren' },
            { value: 'invisible', label: 'Unsichtbar' },
          ] },
          { type: 'select', path: 'activityType', label: 'Aktivitaet', options: [
            { value: 'watching', label: 'Schaut' },
            { value: 'playing', label: 'Spielt' },
            { value: 'listening', label: 'Hoert' },
            { value: 'competing', label: 'Tritt an in' },
            { value: 'custom', label: 'Eigener Status' },
            { value: 'none', label: 'Keine Aktivitaet' },
          ] },
          { type: 'text', path: 'activityText', label: 'Text', full: true, hint: 'Zum Beispiel "den Server" ergibt "Schaut den Server".' },
        ],
      },
    ],
  };

  SECTIONS.botvoice = {
    title: 'Bot-Voice',
    desc: 'Der Bot sitzt dauerhaft in seinem eigenen Sprachkanal "NICHT STOEREN!", nicht stummgeschaltet. Wer versucht beizutreten, fliegt sofort raus.',
    groups: [
      {
        title: 'Einrichtung',
        desc: 'Kanal erstellen legt "NICHT STOEREN!" an und der Bot geht direkt rein.',
        action: { id: 'bv-setup', label: 'Kanal erstellen' },
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Bot sitzt im eigenen Kanal', full: true },
          { type: 'voice', path: 'channelId', label: 'Kanal des Bots', hint: 'Wird mit Kanal erstellen automatisch gesetzt.' },
          { type: 'category', path: 'categoryId', label: 'Kategorie fuer den neuen Kanal', hint: 'Leer: ganz oben ohne Kategorie.' },
        ],
      },
    ],
  };

  SECTIONS.prefix = {
    title: 'Prefix-Befehle',
    desc: 'Befehle mit Komma im Chat, zum Beispiel ,ss fuer einen Screenshot oder ,games fuer alle Minispiele. ,help zeigt alles.',
    groups: [
      {
        title: 'Einstellungen',
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Prefix-Befehle aktivieren', full: true },
          { type: 'text', path: 'prefix', label: 'Prefix', hint: 'Standard: ,' },
          { type: 'channel', path: 'mediaChannelId', label: 'Media-Kanal fuer ,ss', hint: 'Hier landen die Screenshots. Leer: im selben Kanal.' },
          { type: 'toggle', path: 'games', label: 'Minispiele erlauben', hint: ',games zeigt die Liste.' },
          { type: 'toggle', path: 'actions', label: 'Anime-Aktionen erlauben', hint: ',kiss ,slap ,knuddel ,highfive und viele mehr.' },
        ],
      },
    ],
    after: function (el) {
      var p = (state.draft.prefix && state.draft.prefix.prefix) || ',';
      var row = function (c, d) { return '<div class="mrow"><span><code>' + esc(p + c) + '</code></span><span class="hint">' + esc(d) + '</span></div>'; };
      el.innerHTML = '<div class="glass group" style="margin-top:14px"><div class="group-head"><div><h2>Befehle</h2><p>So benutzt man sie im Chat.</p></div></div>' +
        row('ss [anzahl]', 'Screenshot der letzten Nachrichten (Standard 10, max. 30). Als Antwort auf eine Nachricht: ab dort.') +
        row('r @user Rolle', 'Rolle geben oder nehmen. Braucht "Rollen verwalten".') +
        row('activity [tage]', 'Rangliste: wer am meisten schreibt. ,activity 1 / 30 / alle') +
        row('stats', 'Server-Statistik: Mitglieder, Bots, Boosts, Kanaele') +
        row('games', 'Liste aller Minispiele') +
        row('kiss @user', 'Anime-GIF, genauso ,slap ,knuddel ,highfive ,pat ,cuddle ,bonk ...') +
        row('help', 'Alle Befehle') + '</div>';
    },
  };

  SECTIONS.rules = {
    title: 'Regeln',
    desc: 'Schreib deine Server-Regeln hier und schick sie mit einem Klick in einen Kanal.',
    groups: [
      {
        title: 'Regeln',
        desc: 'Erst speichern, dann absenden. Jede Zeile wird eine nummerierte Regel.',
        action: { id: 'rules-send', label: 'Absenden' },
        fields: [
          { type: 'channel', path: 'channelId', label: 'Kanal' },
          { type: 'text', path: 'title', label: 'Ueberschrift' },
          { type: 'textarea', path: 'intro', label: 'Einleitung', full: true },
          { type: 'list', path: 'items', label: 'Regeln (eine pro Zeile)', full: true, placeholder: 'Sei respektvoll.' },
          { type: 'text', path: 'footer', label: 'Hinweis unten', full: true },
        ],
      },
    ],
  };

  SECTIONS.activitycheck = {
    title: 'Aktivitaets-Check',
    desc: 'Der Bot fragt regelmaessig, wer noch aktiv ist, und reagiert selbst mit einem gruenen Haken. Wer auch reagiert, ist aktiv. Beim naechsten Check steht dabei, wie viele es beim letzten Mal waren.',
    groups: [
      {
        title: 'Einstellungen',
        desc: 'Nach dem Einschalten kommt der erste Check innerhalb einer Minute.',
        action: { id: 'ac-send', label: 'Jetzt senden' },
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Aktivitaets-Check aktivieren', full: true },
          { type: 'channel', path: 'channelId', label: 'Kanal' },
          { type: 'number', path: 'intervalHours', label: 'Alle wie viele Stunden', hint: 'Standard 24' },
          { type: 'text', path: 'message', label: 'Nachricht', full: true },
          { type: 'toggle', path: 'pingEveryone', label: '@everyone wirklich pingen', hint: 'Aus: Text bleibt stehen, aber niemand wird benachrichtigt.' },
        ],
      },
    ],
  };

  SECTIONS.counting = {
    title: 'Zaehlen',
    desc: 'Im Zaehl-Kanal wird gemeinsam hochgezaehlt: 1, 2, 3 ... Richtige Zahlen bekommen ein Haekchen. Wer sich verzaehlt, setzt alles auf 1 zurueck.',
    groups: [
      {
        title: 'Einstellungen',
        desc: 'Erst speichern, dann im Kanal mit 1 anfangen.',
        action: { id: 'count-reset', label: 'Auf 0 zuruecksetzen' },
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Zaehlen aktivieren', full: true },
          { type: 'channel', path: 'channelId', label: 'Zaehl-Kanal' },
          { type: 'toggle', path: 'allowSameUser', label: 'Gleiche Person darf zweimal hintereinander', hint: 'Aus: Jede Zahl muss von jemand anderem kommen.' },
          { type: 'toggle', path: 'deleteOther', label: 'Nachrichten ohne Zahl loeschen', hint: 'Aus: Im Kanal darf auch normal geschrieben werden.' },
        ],
      },
    ],
    after: function (el) {
      var st = (state.data && state.data.config.countingStats) || { current: 0, highscore: 0 };
      el.innerHTML = '<div class="grid kpis" style="margin-top:14px"><div class="glass kpi"><div class="k">Aktuelle Zahl</div><div class="v">' + st.current + '</div></div><div class="glass kpi"><div class="k">Rekord</div><div class="v">' + st.highscore + '</div></div></div>';
    },
  };

  SECTIONS.tempvoice = {
    title: 'Eigene Sprachkanaele',
    desc: 'Wer den Kanal "Create a Voice" betritt, bekommt automatisch einen eigenen Sprachkanal. Ist er leer, wird er geloescht.',
    groups: [
      {
        title: 'Einrichtung',
        desc: 'Mit "Kanal erstellen" legt der Bot den Kanal "Create a Voice" an und schaltet die Funktion ein. Du kannst auch einen vorhandenen Sprachkanal auswaehlen.',
        action: { id: 'tv-hub', label: 'Kanal erstellen' },
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Eigene Sprachkanaele aktivieren', full: true },
          { type: 'voice', path: 'hubChannelId', label: 'Beitritts-Kanal', hint: 'Wer diesen Kanal betritt, bekommt einen eigenen.' },
          { type: 'category', path: 'categoryId', label: 'Kategorie fuer neue Kanaele', hint: 'Leer: gleiche Kategorie wie der Beitritts-Kanal.' },
        ],
      },
      {
        title: 'Neue Kanaele',
        fields: [
          { type: 'text', path: 'nameTemplate', label: 'Name', hint: 'Platzhalter: <code>{username}</code>' },
          { type: 'number', path: 'userLimit', label: 'Standard-Limit', hint: '0 = kein Limit, maximal 99' },
          { type: 'toggle', path: 'controlPanel', label: 'Steuerung im Kanal-Chat anzeigen', full: true, hint: 'Der Besitzer kann den Kanal dort umbenennen, sperren, ausblenden und ein Limit setzen.' },
        ],
      },
    ],
  };

  SECTIONS.verify = {
    title: 'Verifizierung',
    desc: 'Neue Mitglieder muessen auf einen Button klicken, bevor sie den Server sehen. Schuetzt vor Bots und Raids.',
    groups: [
      {
        title: 'Einstellungen',
        desc: 'Erst speichern, dann Panel senden. Damit Unverifizierte nichts sehen, nimm @everyone das Recht "Kanaele ansehen" und gib es der Verifiziert-Rolle.',
        action: { id: 'send-verify', label: 'Panel senden' },
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Verifizierung aktivieren', full: true },
          { type: 'channel', path: 'channelId', label: 'Verifizierungs-Kanal' },
          { type: 'role', path: 'roleId', label: 'Rolle nach Verifizierung' },
          { type: 'role', path: 'removeRoleId', label: 'Rolle entfernen (optional)', hint: 'Zum Beispiel eine "Unverifiziert"-Rolle.' },
          { type: 'toggle', path: 'captcha', label: 'Rechen-Captcha abfragen', hint: 'Vor der Freischaltung muss eine kleine Rechenaufgabe geloest werden.' },
          { type: 'text', path: 'title', label: 'Titel' },
          { type: 'text', path: 'buttonLabel', label: 'Button-Text' },
          { type: 'textarea', path: 'description', label: 'Beschreibung', full: true },
        ],
      },
    ],
  };

  SECTIONS.buttonroles = {
    title: 'Button-Rollen',
    desc: 'Mitglieder waehlen ihre Rollen selbst per Button. Ein Klick gibt die Rolle, ein zweiter Klick nimmt sie wieder weg.',
    groups: [
      {
        title: 'Panels',
        desc: 'Bis zu 25 Rollen pro Panel. Nach dem Speichern "Senden" klicken. Ein bereits gesendetes Panel wird beim erneuten Senden aktualisiert.',
        fields: [
          {
            type: 'repeater', path: 'panels', full: true, max: 10, addLabel: 'Panel hinzufuegen',
            itemTitle: function (item, i) { return item.title || 'Panel ' + (i + 1); },
            itemAction: { id: 'send-br', label: 'Senden' },
            newItem: function () { return { id: '', channelId: '', title: 'Rollen', description: 'Klicke auf einen Button, um die Rolle zu erhalten oder zu entfernen.', roles: [], messageId: '' }; },
            fields: [
              { type: 'channel', path: 'channelId', label: 'Kanal' },
              { type: 'text', path: 'title', label: 'Titel' },
              { type: 'textarea', path: 'description', label: 'Beschreibung', full: true },
              { type: 'roles', path: 'roles', label: 'Rollen', full: true, assignableOnly: true },
            ],
          },
        ],
      },
    ],
  };

  SECTIONS.levels = {
    title: 'Level-System',
    desc: 'Mitglieder sammeln XP fuer Nachrichten und steigen im Level auf. Befehle: /rank und /leaderboard.',
    groups: [
      {
        title: 'Allgemein',
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Level-System aktivieren', full: true },
          { type: 'number', path: 'xpMin', label: 'Min. XP pro Nachricht' },
          { type: 'number', path: 'xpMax', label: 'Max. XP pro Nachricht' },
          { type: 'number', path: 'cooldownSeconds', label: 'Abklingzeit in Sekunden', hint: 'Nur eine Nachricht pro Zeitraum gibt XP. Verhindert XP-Farming durch Spam.' },
        ],
      },
      {
        title: 'Level-Up-Nachricht',
        fields: [
          { type: 'toggle', path: 'announce', label: 'Level-Up ankuendigen', full: true },
          { type: 'channel', path: 'announceChannelId', label: 'Kanal', hint: 'Leer = im Kanal, in dem geschrieben wurde.' },
          { type: 'textarea', path: 'message', label: 'Nachricht', full: true, hint: 'Platzhalter: <code>{user}</code> <code>{username}</code> <code>{level}</code> <code>{server}</code>' },
        ],
      },
      {
        title: 'Level-Rollen',
        desc: 'Rollen, die ab einem bestimmten Level automatisch vergeben werden.',
        fields: [
          { type: 'toggle', path: 'stackRoles', label: 'Rollen behalten', hint: 'Aus = nur die hoechste erreichte Level-Rolle bleiben.', full: true },
          {
            type: 'repeater', path: 'levelRoles', full: true, max: 25, addLabel: 'Level-Rolle hinzufuegen',
            itemTitle: function (item) { return 'Ab Level ' + (item.level || 0); },
            newItem: function () { return { level: 5, roleId: '' }; },
            fields: [
              { type: 'number', path: 'level', label: 'Level' },
              { type: 'role', path: 'roleId', label: 'Rolle', assignableOnly: true },
            ],
          },
        ],
      },
      {
        title: 'Ausnahmen',
        fields: [
          { type: 'channels', path: 'ignoredChannels', label: 'Kanaele ohne XP', full: true },
          { type: 'roles', path: 'ignoredRoles', label: 'Rollen ohne XP', full: true },
        ],
      },
    ],
    after: renderLeaderboard,
  };

  SECTIONS.logs = {
    title: 'Logs',
    desc: 'Protokolliert Ereignisse auf dem Server in einem Kanal.',
    groups: [
      {
        title: 'Log-Kanal',
        fields: [{ type: 'channel', path: 'channelId', label: 'Kanal fuer Logs', hint: 'Am besten ein privater Team-Kanal.' }],
      },
      {
        title: 'Was protokolliert wird',
        fields: [
          { type: 'toggle', path: 'messageDelete', label: 'Geloeschte Nachrichten' },
          { type: 'toggle', path: 'messageEdit', label: 'Bearbeitete Nachrichten' },
          { type: 'toggle', path: 'memberJoin', label: 'Beitritte' },
          { type: 'toggle', path: 'memberLeave', label: 'Austritte' },
          { type: 'toggle', path: 'memberRoles', label: 'Rollen von Mitgliedern' },
          { type: 'toggle', path: 'nicknames', label: 'Nickname-Aenderungen' },
          { type: 'toggle', path: 'channels', label: 'Kanaele erstellt, geloescht, umbenannt' },
          { type: 'toggle', path: 'roles', label: 'Rollen erstellt, geloescht, geaendert' },
          { type: 'toggle', path: 'bans', label: 'Banns und Entbannungen' },
          { type: 'toggle', path: 'voice', label: 'Sprachkanaele betreten und verlassen' },
        ],
      },
    ],
  };

  SECTIONS.warns = {
    title: 'Verwarnungen',
    desc: 'Verwarne Mitglieder mit /warn. Ab einer bestimmten Anzahl greift automatisch eine Strafe. Eintraege landen im Sicherheits-Log.',
    groups: [
      {
        title: 'Automatische Strafen',
        desc: '0 = deaktiviert. Es greift immer die hoechste erreichte Stufe.',
        fields: [
          { type: 'toggle', path: 'dmUser', label: 'Mitglied per DM ueber die Verwarnung informieren', full: true },
          { type: 'number', path: 'timeoutAt', label: 'Timeout ab Verwarnung Nr.' },
          { type: 'number', path: 'timeoutMinutes', label: 'Timeout-Dauer in Minuten' },
          { type: 'number', path: 'kickAt', label: 'Kick ab Verwarnung Nr.' },
          { type: 'number', path: 'banAt', label: 'Bann ab Verwarnung Nr.' },
        ],
      },
    ],
    after: renderWarnList,
  };

  SECTIONS.automod = {
    title: 'Auto-Moderation',
    desc: 'Filtert gesperrte Woerter, Schreien in Grossbuchstaben und Zeichen-Spam. Owner, Founder-Rollen und Mitglieder mit "Nachrichten verwalten" sind ausgenommen.',
    groups: [
      {
        title: 'Wortfilter',
        desc: 'Erkennt auch einfache Tarnungen wie 1d1ot oder @ statt a.',
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Auto-Moderation aktivieren', full: true },
          { type: 'list', path: 'words', label: 'Gesperrte Woerter', full: true, hint: 'Ein Wort oder eine Wortgruppe pro Zeile.', placeholder: 'beispielwort' },
          { type: 'toggle', path: 'wholeWords', label: 'Nur ganze Woerter', hint: 'Aus = auch innerhalb anderer Woerter (Vorsicht vor Fehltreffern).' },
          { type: 'toggle', path: 'notify', label: 'Kurzen Hinweis im Kanal zeigen' },
        ],
      },
      {
        title: 'Massnahme',
        fields: [
          { type: 'select', path: 'action', label: 'Was passiert', options: [
            { value: 'delete', label: 'Nur Nachricht loeschen' },
            { value: 'warn', label: 'Loeschen und verwarnen' },
            { value: 'timeout', label: 'Loeschen und Timeout' },
          ] },
          { type: 'number', path: 'timeoutMinutes', label: 'Timeout in Minuten', hint: 'Nur bei "Loeschen und Timeout".' },
        ],
      },
      {
        title: 'Weitere Filter',
        fields: [
          { type: 'toggle', path: 'caps.enabled', label: 'Grossbuchstaben-Filter', full: true },
          { type: 'number', path: 'caps.minLength', label: 'Ab wie vielen Buchstaben' },
          { type: 'number', path: 'caps.percent', label: 'Anteil Grossbuchstaben in %' },
          { type: 'toggle', path: 'repeat.enabled', label: 'Zeichen-Wiederholung filtern', full: true, hint: 'Zum Beispiel "neeeeeeeeeeein".' },
          { type: 'number', path: 'repeat.maxRepeat', label: 'Erlaubte Wiederholungen' },
        ],
      },
      {
        title: 'Ausnahmen',
        fields: [
          { type: 'channels', path: 'ignoredChannels', label: 'Kanaele ohne Filter', full: true },
          { type: 'roles', path: 'ignoredRoles', label: 'Rollen ohne Filter', full: true },
        ],
      },
    ],
  };

  SECTIONS.autoresponder = {
    title: 'Auto-Antworten',
    desc: 'Der Bot antwortet automatisch, wenn eine Nachricht ein Stichwort enthaelt. Gut fuer haeufige Fragen.',
    groups: [
      {
        title: 'Allgemein',
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Auto-Antworten aktivieren', full: true },
          { type: 'number', path: 'cooldownSeconds', label: 'Pause pro Kanal in Sekunden', hint: 'Verhindert, dass der Bot mehrfach hintereinander antwortet.' },
        ],
      },
      {
        title: 'Antworten',
        desc: 'Platzhalter: {user} {username} {server} {channel} {memberCount}',
        fields: [
          {
            type: 'repeater', path: 'responses', full: true, max: 25, addLabel: 'Antwort hinzufuegen',
            itemTitle: function (item, i) { return item.trigger ? '"' + item.trigger + '"' : 'Antwort ' + (i + 1); },
            newItem: function () { return { trigger: '', response: '', match: 'contains', reply: true, useEmbed: false }; },
            fields: [
              { type: 'text', path: 'trigger', label: 'Stichwort' },
              { type: 'select', path: 'match', label: 'Vergleich', options: [
                { value: 'contains', label: 'Nachricht enthaelt' },
                { value: 'startsWith', label: 'Nachricht beginnt mit' },
                { value: 'exact', label: 'Nachricht ist genau' },
              ] },
              { type: 'textarea', path: 'response', label: 'Antwort', full: true },
              { type: 'toggle', path: 'reply', label: 'Als Antwort auf die Nachricht' },
              { type: 'toggle', path: 'useEmbed', label: 'Als Embed' },
            ],
          },
        ],
      },
    ],
  };

  SECTIONS.birthdays = {
    title: 'Geburtstage',
    desc: 'Mitglieder tragen ihren Geburtstag mit /birthday setzen ein. Der Bot gratuliert und vergibt auf Wunsch eine Rolle fuer den Tag.',
    groups: [
      {
        title: 'Gratulation',
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Geburtstage aktivieren', full: true },
          { type: 'channel', path: 'channelId', label: 'Kanal' },
          { type: 'role', path: 'roleId', label: 'Geburtstags-Rolle (optional)', assignableOnly: true },
          { type: 'number', path: 'hour', label: 'Uhrzeit (Stunde, 0 bis 23)', hint: 'Uhrzeit des PCs, auf dem der Bot laeuft.' },
          { type: 'textarea', path: 'message', label: 'Nachricht', full: true, hint: 'Platzhalter: <code>{user}</code> <code>{username}</code> <code>{server}</code>' },
        ],
      },
    ],
    after: renderBirthdays,
  };

  SECTIONS.counters = {
    title: 'Statistik-Kanaele',
    desc: 'Kanalnamen zeigen live Zahlen, zum Beispiel "Mitglieder: 1.234". Am besten Sprachkanaele, die niemand betreten darf.',
    groups: [
      {
        title: 'Zaehler',
        desc: 'Discord erlaubt nur 2 Umbenennungen pro Kanal in 10 Minuten. Der Bot aktualisiert deshalb alle 10 Minuten.',
        action: { id: 'counters-now', label: 'Jetzt aktualisieren' },
        fields: [
          { type: 'toggle', path: 'enabled', label: 'Statistik-Kanaele aktivieren', full: true },
          {
            type: 'repeater', path: 'items', full: true, max: 10, addLabel: 'Zaehler hinzufuegen',
            itemTitle: function (item) { return String(item.format || '').replace('{count}', '123'); },
            newItem: function () { return { type: 'members', channelId: '', format: 'Mitglieder: {count}' }; },
            fields: [
              { type: 'select', path: 'type', label: 'Zahl', options: [
                { value: 'members', label: 'Mitglieder gesamt' },
                { value: 'humans', label: 'Menschen' },
                { value: 'bots', label: 'Bots' },
                { value: 'boosts', label: 'Server-Boosts' },
                { value: 'channels', label: 'Kanaele' },
                { value: 'roles', label: 'Rollen' },
              ] },
              { type: 'anychannel', path: 'channelId', label: 'Kanal' },
              { type: 'text', path: 'format', label: 'Name', full: true, hint: '<code>{count}</code> wird durch die Zahl ersetzt.' },
            ],
          },
        ],
      },
    ],
  };

  SECTIONS.reminders = {
    title: 'Erinnerungen',
    desc: 'Mitglieder setzen mit /remind neu eine Erinnerung. Der Bot meldet sich zur Zeit im selben Kanal oder per DM.',
    groups: [
      {
        title: 'Grenzen',
        fields: [{ type: 'number', path: 'maxPerUser', label: 'Max. offene Erinnerungen pro Nutzer' }],
      },
    ],
    after: renderReminders,
  };

  // Befehle-Seite um neue Befehle erweitern
  SECTIONS.commands.groups.splice(1, 0, {
    title: 'Verwarnungen und Level',
    fields: [
      { type: 'toggle', path: 'warn', label: '/warn', hint: 'Verwarnt ein Mitglied. Benoetigt "Mitglieder moderieren".', full: true },
      { type: 'toggle', path: 'warnings', label: '/warnings', hint: 'Zeigt die Verwarnungen eines Mitglieds.', full: true },
      { type: 'toggle', path: 'clearwarns', label: '/clearwarns', hint: 'Loescht alle Verwarnungen eines Mitglieds.', full: true },
      { type: 'toggle', path: 'rank', label: '/rank', hint: 'Zeigt Level und XP.', full: true },
      { type: 'toggle', path: 'leaderboard', label: '/leaderboard', hint: 'Zeigt die Top 10.', full: true },
    ],
  });

  SECTIONS.commands.groups.splice(2, 0, {
    title: 'Community',
    fields: [
      { type: 'toggle', path: 'poll', label: '/poll', hint: 'Erstellt eine Umfrage. Benoetigt "Nachrichten verwalten".', full: true },
      { type: 'toggle', path: 'remind', label: '/remind', hint: 'Erinnerungen setzen, anzeigen und loeschen.', full: true },
      { type: 'toggle', path: 'birthday', label: '/birthday', hint: 'Geburtstag eintragen und die naechsten anzeigen.', full: true },
    ],
  });

  SECTIONS.commands.groups.splice(3, 0, {
    title: 'Minispiele',
    fields: [
      { type: 'toggle', path: 'tictactoe', label: '/tictactoe', hint: 'Tic Tac Toe gegen jemanden oder gegen den Bot.', full: true },
      { type: 'toggle', path: 'ssp', label: '/ssp', hint: 'Schere, Stein, Papier. Die Wahl bleibt bis zum Ende geheim.', full: true },
      { type: 'toggle', path: 'coinflip', label: '/coinflip', hint: 'Wirft eine Muenze.', full: true },
    ],
  });

  var CUSTOM_PAGES = { overview: 'Uebersicht', stats: 'Statistik', setup: 'Server-Setup', giveaways: 'Giveaways', embed: 'Embed-Sender', polls: 'Umfragen', appearance: 'Aussehen' };
  var PAGE_DESC = { overview: 'Alles auf einen Blick', stats: 'Aktivitaet und Wachstum deines Servers', setup: 'Rollen, Kategorien und Kanaele erstellen', giveaways: 'Gewinnspiele starten und verwalten', embed: 'Eigene Nachrichten mit Embed senden', polls: 'Umfragen direkt in einen Kanal senden', appearance: 'Hintergrund, Farben und Bewegung fuer dein Dashboard', bot: 'Status des Bots auf allen Servern' };
  var NAV_COLOR = { overview: '#a78bfa', stats: '#38bdf8', welcome: '#4ade80', autorole: '#2dd4bf', verify: '#22c55e', buttonroles: '#f472b6', tickets: '#fbbf24', levels: '#60a5fa', giveaways: '#fb7185', embed: '#c084fc', polls: '#facc15', birthdays: '#f9a8d4', reminders: '#fdba74', autoresponder: '#34d399', counters: '#93c5fd', security: '#ef4444', automod: '#f87171', warns: '#f59e0b', logs: '#cbd5e1', commands: '#818cf8', setup: '#5eead4', appearance: '#e879f9', bot: '#8b5cf6' };
  var CAT_COLOR = { Allgemein: '#4ade80', Community: '#60a5fa', Moderation: '#ef4444', Werkzeuge: '#5eead4', Bot: '#8b5cf6' };

  var NAV_GROUPS = [
    { label: 'Dashboard', items: [
      { id: 'overview', label: 'Uebersicht' },
      { id: 'stats', label: 'Statistik' },
    ] },
    { label: 'Allgemein', items: [
      { id: 'welcome', label: 'Willkommen' },
      { id: 'rules', label: 'Regeln' },
      { id: 'prefix', label: 'Prefix-Befehle' },
      { id: 'autorole', label: 'Auto-Rollen' },
      { id: 'verify', label: 'Verifizierung' },
      { id: 'buttonroles', label: 'Button-Rollen' },
    ] },
    { label: 'Community', items: [
      { id: 'tickets', label: 'Tickets' },
      { id: 'tempvoice', label: 'Sprachkanaele' },
      { id: 'botvoice', label: 'Bot-Voice' },
      { id: 'counting', label: 'Zaehlen' },
      { id: 'activitycheck', label: 'Aktivitaets-Check' },
      { id: 'levels', label: 'Level-System' },
      { id: 'giveaways', label: 'Giveaways' },
      { id: 'polls', label: 'Umfragen' },
      { id: 'birthdays', label: 'Geburtstage' },
      { id: 'reminders', label: 'Erinnerungen' },
      { id: 'autoresponder', label: 'Auto-Antworten' },
      { id: 'embed', label: 'Embed-Sender' },
      { id: 'counters', label: 'Statistik-Kanaele' },
    ] },
    { label: 'Moderation', items: [
      { id: 'security', label: 'Sicherheit' },
      { id: 'automod', label: 'Auto-Moderation' },
      { id: 'warns', label: 'Verwarnungen' },
      { id: 'logs', label: 'Logs' },
      { id: 'commands', label: 'Befehle' },
    ] },
    { label: 'Werkzeuge', items: [
      { id: 'setup', label: 'Server-Setup' },
      { id: 'appearance', label: 'Aussehen' },
    ] },
  ];
  function navIcon(id) {
    return '<span class="nico" style="--c:' + (NAV_COLOR[id] || '#fff') + '">' + icon(id) + '</span>';
  }

  // ---------- State ----------
  var state = {
    user: null,
    guilds: [],
    guildId: null,
    section: 'overview',
    data: null, // { guild, channels, roles, config }
    botConfig: null,
    wizard: { step: 1, type: null, variant: null, preview: null },
    embedDraft: { channelId: '', content: '', title: '', description: '', color: '#5b7cfa', footer: '', image: '', thumbnail: '', timestamp: false, allowPings: false },
    pollDraft: { channelId: '', question: '', answers: '', hours: '24', multi: false },
    statsDays: 30,
    giveawayDraft: { channelId: '', prize: '', description: '', winners: 1, duration: 1, unit: '1440', requiredRoleId: '' },
    draft: {},
    dirty: {},
  };

  // ---------- Routing ----------
  function parseRoute() {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    return { guildId: parts[0] || null, section: parts[1] || 'overview' };
  }
  function go(guildId, section) {
    location.hash = guildId ? '/' + guildId + '/' + (section || 'overview') : '';
  }

  function hasDirty() {
    return Object.keys(state.dirty).some(function (k) { return state.dirty[k]; });
  }

  window.addEventListener('beforeunload', function (e) {
    if (hasDirty()) { e.preventDefault(); e.returnValue = ''; }
  });

  window.addEventListener('hashchange', route);

  function route() {
    var r = parseRoute();
    $('#sidebar').classList.remove('open');
    if (!r.guildId) {
      state.guildId = null;
      state.data = null;
      renderSidebar();
      renderGuildPicker();
      return;
    }
    if (!SECTIONS[r.section] && !CUSTOM_PAGES[r.section]) r.section = 'overview';
    if (r.section === 'bot' && !(state.user && state.user.isOwner)) r.section = 'overview';
    if (r.guildId !== state.guildId) {
      if (hasDirty() && !confirm('Ungespeicherte Aenderungen verwerfen?')) {
        history.replaceState(null, '', '#/' + state.guildId + '/' + state.section);
        return;
      }
      state.guildId = r.guildId;
      state.section = r.section;
      loadGuild();
      return;
    }
    state.section = r.section;
    renderSidebar();
    renderSection();
  }

  // ---------- Laden ----------
  function loadGuild() {
    state.data = null;
    state.draft = {};
    state.dirty = {};
    updateSavebar();
    renderSidebar();
    $('#view').innerHTML = '<div class="loader"><div class="spinner"></div><span>Lade Servereinstellungen ...</span></div>';
    api('/api/guilds/' + state.guildId)
      .then(function (data) {
        // Aeltere Bot-Version: fehlende Module mit Standardwerten auffuellen
        var NEW = { automod: { enabled: false, words: [], caps: {}, repeat: {}, ignoredChannels: [], ignoredRoles: [] }, autoresponder: { enabled: false, responses: [] }, birthdays: { enabled: false }, counters: { enabled: false, items: [] }, reminders: { maxPerUser: 5 }, counting: { enabled: false, channelId: '', allowSameUser: false, deleteOther: false }, botvoice: { enabled: false, channelId: '', categoryId: '' }, prefix: { enabled: true, prefix: ',', mediaChannelId: '', actions: true, games: true }, rules: { channelId: '', title: 'Regeln', intro: '', items: [], footer: '' }, activitycheck: { enabled: false, channelId: '', intervalHours: 24, message: '@everyone still active?', pingEveryone: true }, tempvoice: { enabled: false, hubChannelId: '', categoryId: '', nameTemplate: '{username}s Voice', userLimit: 0, controlPanel: true } };
        Object.keys(NEW).forEach(function (k) { if (!data.config[k]) data.config[k] = NEW[k]; });
        state.data = data;
        resetDrafts();
        renderSidebar();
        renderSection();
      })
      .catch(function (err) {
        $('#view').innerHTML = '<div class="glass empty-state"><h2 style="color:var(--text);margin-bottom:8px">Kein Zugriff</h2><p>' + esc(err.message) + '</p><br><a class="btn btn-ghost" href="#">Zur Serverauswahl</a></div>';
      });
  }

  function sourceFor(key) {
    return key === 'bot' ? state.botConfig || {} : state.data.config[key];
  }

  function resetDrafts(keepDirty) {
    Object.keys(SECTIONS).forEach(function (key) {
      if (keepDirty && state.dirty[key]) return;
      state.draft[key] = clone(sourceFor(key));
      state.dirty[key] = false;
    });
    updateSavebar();
  }

  // ---------- Sidebar ----------
  var openCats = (function () { try { return JSON.parse(localStorage.getItem('qb_cats')) || {}; } catch (e) { return {}; } })();
  function catOpen(g) {
    var hasActive = g.items.some(function (n) { return n.id === state.section; });
    if (hasActive) return true;
    return openCats[g.label] !== undefined ? openCats[g.label] : g.label === 'Dashboard';
  }
  var CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
  var SWAP_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="21" y1="3" x2="12" y2="12"/><path d="M8 21H3v-5"/><line x1="3" y1="21" x2="12" y2="12"/></svg>';

  function renderSidebar() {
    var g = state.data && state.data.guild;
    var current = $('#guild-current');
    current.innerHTML = state.guildId && g
      ? '<a href="#" class="guild-current" title="Server wechseln"><div class="avatar">' + (g.icon ? '<img src="' + esc(g.icon) + '" alt="">' : esc(initials(g.name))) + '</div><div class="guild-head"><span>' + esc(g.name) + '</span><small>' + Number(g.memberCount).toLocaleString('de-DE') + ' Mitglieder</small></div><span class="switch-ic">' + SWAP_ICON + '</span></a>'
      : '';

    var nav = $('#nav');
    if (state.guildId) {
      var groups = NAV_GROUPS.slice();
      if (state.user && state.user.isOwner) groups.push({ label: 'Bot', items: [{ id: 'bot', label: 'Bot-Einstellungen' }] });
      nav.innerHTML = groups.map(function (g) {
        var open = catOpen(g);
        return '<button class="cat-head' + (open ? '' : ' closed') + '" data-cat="' + esc(g.label) + '">' + CHEV + '<span>' + g.label + '</span><span class="n">' + g.items.length + '</span></button>' +
          (open ? g.items.map(function (n) {
            return '<a class="nav-item ' + (state.section === n.id ? 'active' : '') + '" href="#/' + state.guildId + '/' + n.id + '">' + navIcon(n.id) + '<span>' + n.label + '</span></a>';
          }).join('') : '');
      }).join('');
    } else {
      nav.innerHTML = '<p class="hint" style="padding:16px 8px">Waehle links oder in der Liste einen Server.</p>';
    }

    if (state.user) {
      $('#user-box').innerHTML = avatar(state.user.avatar, state.user.displayName, 'round') +
        '<div class="meta"><div class="name">' + esc(state.user.displayName) + '</div><div class="sub">' + (state.user.isOwner ? 'Bot-Owner' : '@' + esc(state.user.username)) + '</div></div>' +
        (state.guildId ? '<a class="icon-btn" style="border:none" href="#/' + state.guildId + '/appearance" title="Aussehen">' + icon('appearance') + '</a>' : '') +
        '<button class="icon-btn" style="border:none" id="logout-btn" title="Abmelden">' + icon('logout') + '</button>';
    }
  }
  document.addEventListener('click', function (e) {
    var h = e.target.closest('.cat-head');
    if (h) {
      var grp = NAV_GROUPS.filter(function (g) { return g.label === h.dataset.cat; })[0];
      openCats[h.dataset.cat] = grp ? !catOpen(grp) : !openCats[h.dataset.cat];
      try { localStorage.setItem('qb_cats', JSON.stringify(openCats)); } catch (x) {}
      renderSidebar();
      return;
    }
  });

  // ---------- Serverauswahl ----------
  function renderGuildPicker() {
    var list = state.guilds;
    var html = '<div class="page-head"><div><h1>Server auswaehlen</h1><p>Server, auf denen du die Berechtigung "Server verwalten" hast.</p></div></div>';
    if (!list.length) {
      html += '<div class="glass empty-state">Keine Server gefunden.</div>';
    } else {
      html += '<div class="grid guild-grid">' + list.map(function (g) {
        var btn = g.botPresent
          ? '<a class="btn btn-primary btn-sm" href="#/' + g.id + '/overview">Verwalten</a>'
          : '<a class="btn btn-ghost btn-sm" href="' + esc(g.inviteUrl) + '" target="_blank" rel="noopener">Einladen</a>';
        return '<div class="guild-card glass">' + avatar(g.icon, g.name, 'lg') +
          '<div class="meta"><div class="name">' + esc(g.name) + '</div><div class="sub">' + (g.botPresent ? 'Bot ist aktiv' : 'Bot nicht auf dem Server') + '</div></div>' + btn + '</div>';
      }).join('') + '</div>';
    }
    $('#view').innerHTML = html;
  }

  // ---------- Uebersicht ----------
  function moduleState(id, c) {
    var M = {
      welcome: ['welcome:enabled', c.welcome.enabled], autorole: ['autorole:enabled', c.autorole.enabled], verify: ['verify:enabled', c.verify.enabled],
      buttonroles: [null, c.buttonroles.panels.length > 0], tickets: ['tickets:enabled', c.tickets.enabled], tempvoice: ['tempvoice:enabled', c.tempvoice && c.tempvoice.enabled], counting: ['counting:enabled', c.counting && c.counting.enabled], prefix: ['prefix:enabled', c.prefix && c.prefix.enabled], botvoice: ['botvoice:enabled', c.botvoice && c.botvoice.enabled], activitycheck: ['activitycheck:enabled', c.activitycheck && c.activitycheck.enabled], rules: [null, !!(c.rules && c.rules.channelId)], levels: ['levels:enabled', c.levels.enabled],
      giveaways: [null, c.giveawayCount > 0], birthdays: ['birthdays:enabled', c.birthdays.enabled], autoresponder: ['autoresponder:enabled', c.autoresponder.enabled],
      counters: ['counters:enabled', c.counters.enabled], reminders: [null, c.commands.remind !== false], polls: [null, c.commands.poll !== false], embed: [null, null],
      security: ['security:antiLink.enabled', c.security.antiLink.enabled], automod: ['automod:enabled', c.automod.enabled], warns: [null, true], logs: [null, !!c.logs.channelId],
      commands: [null, true],
    };
    return M[id] || [null, null];
  }
  function renderOverview() {
    var d = state.data, c = d.config;
    var cats = NAV_GROUPS.filter(function (g) { return g.label !== 'Dashboard' && g.label !== 'Werkzeuge'; });
    var total = 0, active = 0;
    var catHtml = cats.map(function (g) {
      var on = 0, cnt = 0;
      var rows = g.items.map(function (n) {
        var st = moduleState(n.id, c);
        if (st[1] !== null) { cnt++; if (st[1]) on++; }
        var right = st[0] ? '<label class="switch" title="Ein/Aus"><input type="checkbox" data-quick="' + st[0] + '"' + (st[1] ? ' checked' : '') + '><span class="slider"></span></label>'
          : st[1] === null ? '' : '<span class="badge ' + (st[1] ? 'on' : '') + '">' + (st[1] ? 'Aktiv' : 'Aus') + '</span>';
        return '<div class="mrow"><a href="#/' + state.guildId + '/' + n.id + '">' + navIcon(n.id) + '<span>' + esc(n.label) + '</span></a>' + right + '</div>';
      }).join('');
      total += cnt; active += on;
      var catC = CAT_COLOR[g.label] || '#fff';
      return '<div class="cat-card" style="--c:' + catC + '"><div class="top"><span class="ibox sm" style="--c:' + catC + '">' + icon(g.items[0].id) + '</span><h3>' + g.label + '</h3><span class="cnt">' + on + ' von ' + cnt + ' aktiv</span></div>' + rows + '</div>';
    }).join('');
    var todos = [];
    function todo(cond, text, id) { if (cond) todos.push('<a href="#/' + state.guildId + '/' + id + '"><span class="st"></span>' + esc(text) + '</a>'); }
    todo(!c.security.logChannelId, 'Sicherheits-Log-Kanal festlegen', 'security');
    todo(!c.logs.channelId, 'Log-Kanal fuer Server-Ereignisse festlegen', 'logs');
    todo(c.welcome.enabled && !c.welcome.channelId, 'Kanal fuer Willkommensnachricht waehlen', 'welcome');
    todo(c.tickets.enabled && !c.tickets.panelChannelId, 'Ticket-Panel-Kanal waehlen und Panel senden', 'tickets');
    todo(c.tickets.enabled && !c.tickets.supportRoles.length, 'Support-Rollen fuer Tickets festlegen', 'tickets');
    todo(c.verify.enabled && !c.verify.roleId, 'Rolle fuer Verifizierung waehlen', 'verify');
    todo(c.birthdays.enabled && !c.birthdays.channelId, 'Kanal fuer Geburtstage waehlen', 'birthdays');
    todo(c.automod.enabled && !c.automod.words.length && !c.automod.caps.enabled && !c.automod.repeat.enabled, 'Woerter fuer die Auto-Moderation eintragen', 'automod');
    var kpi = function (k, v, sub) { return '<div class="glass kpi"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="d">' + sub + '</div></div>'; };
    $('#view').innerHTML =
      '<div class="page-head"><div><h1>' + esc(d.guild.name) + '</h1><p>Uebersicht ueber deinen Server</p></div></div>' +
      '<div class="ov-top">' +
        kpi('Mitglieder', fmt(d.guild.memberCount), fmt(c.stats.joins) + ' Beitritte seit Start') +
        kpi('Offene Tickets', fmt(c.tickets.openCount), fmt(c.stats.ticketsCreated) + ' Tickets insgesamt') +
        kpi('Moderation', fmt(c.stats.warnings + c.stats.securityActions), fmt(c.stats.warnings) + ' Verwarnungen') +
        kpi('Module aktiv', active + ' / ' + total, fmt(c.levelUsers) + ' Nutzer mit XP') +
      '</div>' +
      '<div class="glass group" style="margin-bottom:14px"><div class="group-head"><div><h2>Server-Statistik</h2><p>Live vom Server. Im Discord mit <code>,stats</code> abrufbar.</p></div></div><div id="ov-server" class="kpis" style="margin-bottom:0"><div class="hint">Lade ...</div></div></div>' +
      '<div class="ov-grid"><div class="glass group ov-chart"><div class="group-head" style="margin-bottom:6px"><div><h2>Mitglieder, letzte 14 Tage</h2><p><a href="#/' + state.guildId + '/stats" style="color:var(--accent-2)">Ganze Statistik ansehen</a></p></div></div><div id="ov-chart" class="hint">Lade ...</div></div>' +
      '<div class="glass group"><div class="group-head"><div><h2>Noch einzurichten</h2><p>' + (todos.length ? todos.length + ' offene Punkte' : 'Alles eingerichtet') + '</p></div></div><div class="todo">' +
      (todos.length ? todos.join('') : '<a href="#/' + state.guildId + '/stats"><span class="st ok"></span>Alles Wichtige ist eingerichtet.</a>') + '</div></div></div>' +
      '<div class="cat-cards">' + catHtml + '</div>';
    api(guildPath('/serverstats')).then(function (x) {
      var el = $('#ov-server'); if (!el || state.section !== 'overview') return;
      var t = function (k, v, sub) { return '<div class="glass kpi"><div class="k">' + k + '</div><div class="v">' + v + '</div>' + (sub ? '<div class="d">' + sub + '</div>' : '') + '</div>'; };
      el.innerHTML =
        t('Mitglieder', fmt(x.members), fmt(x.humans) + ' Menschen') +
        t('Bots', fmt(x.bots)) +
        t('Boosts', fmt(x.boosts), 'Level ' + x.boostLevel + ', ' + fmt(x.boosters) + ' Booster') +
        t('Kanaele', fmt(x.text + x.voice), x.text + ' Text, ' + x.voice + ' Sprache') +
        t('Rollen', fmt(x.roles)) +
        t('Emojis', fmt(x.emojis), fmt(x.stickers) + ' Sticker') +
        t('Im Voice', fmt(x.inVoice), 'gerade') +
        t('Erstellt', '<span style="font-size:22px">' + new Date(x.created).toLocaleDateString('de-DE') + '</span>');
    }).catch(function () { var el = $('#ov-server'); if (el) el.innerHTML = '<div class="hint">Nicht verfuegbar. Bot neu starten.</div>'; });
    api(guildPath('/stats?days=14')).then(function (st) {
      var el = $('#ov-chart'); if (!el || state.section !== 'overview') return;
      el.className = ''; el.innerHTML = lineChart(st.days, 'members', 'Mitglieder', ACCENT_LINE, true);
    }).catch(function () { var el = $('#ov-chart'); if (el) el.textContent = 'Keine Statistik verfuegbar. Laeuft die neue Bot-Version?'; });
  }

  function SECTIONS_TITLE(id) {
    return CUSTOM_PAGES[id] || SECTIONS[id].title;
  }

  function quickToggle(input) {
    var parts = input.dataset.quick.split(':');
    var mod = parts[0];
    var body = clone(state.data.config[mod]);
    setPath(body, parts[1], input.checked);
    input.disabled = true;
    api('/api/guilds/' + state.guildId + '/config/' + mod, { method: 'PUT', body: body })
      .then(function (res) {
        state.data.config = res.config;
        resetDrafts(true);
        renderOverview();
        toast(SECTIONS[mod].title + (input.checked ? ' aktiviert.' : ' deaktiviert.'), 'success');
      })
      .catch(function (err) {
        input.checked = !input.checked;
        input.disabled = false;
        toast(err.message, 'error');
      });
  }

  // ---------- Server-Setup ----------
  function renderSetup() {
    var cats = state.data.channels.filter(function (c) { return c.type === 'category'; });
    var roles = state.data.roles.filter(function (r) { return !r.managed; });
    function opt(key, label, hint, on) {
      return '<div class="field full"><label class="toggle-row"><div><div class="label">' + label + '</div><div class="hint">' + hint + '</div></div>' +
        '<span class="switch"><input type="checkbox" data-setup="' + key + '"' + (on ? ' checked' : '') + '><span class="slider"></span></span></label></div>';
    }
    var html =
      '<div class="page-head"><div><h1>Server-Setup</h1><p>Erstellt Rollen, Kategorien und Kanaele direkt auf deinem Server.</p></div></div>' +

      renderWizard() +

      '<div class="group glass"><div class="group-head"><div><h2>Kanal erstellen</h2></div>' +
      '<button class="btn btn-ghost btn-sm" data-action="create-channel">Kanal erstellen</button></div><div class="fields">' +
      '<div class="field"><label>Name</label><input class="input" id="ch-name" maxlength="100" placeholder="neuer-kanal"></div>' +
      '<div class="field"><label>Typ</label><select class="input" id="ch-type"><option value="text">Textkanal</option><option value="voice">Sprachkanal</option><option value="category">Kategorie</option></select></div>' +
      '<div class="field"><label>Kategorie</label><select class="input" id="ch-parent"><option value="">Keine Kategorie</option>' +
      cats.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"></div>' +
      opt('ch-private', 'Privat', 'Nur ausgewaehlte Rollen sehen den Kanal', false) +
      opt('ch-readonly', 'Nur lesen', 'Mitglieder koennen nicht schreiben (nur Textkanaele)', false) +
      '<div class="field full"><label>Rollen mit Zugriff (bei privat)</label><div class="chips" id="ch-roles">' +
      roles.map(function (r) {
        var color = r.color && r.color !== '#000000' ? r.color : '#6b6880';
        return '<label class="chip"><input type="checkbox" value="' + r.id + '"><span class="swatch" style="background:' + esc(color) + '"></span>' + esc(r.name) + '</label>';
      }).join('') + '</div></div></div></div>' +

      '<div class="group glass"><div class="group-head"><div><h2>Rolle erstellen</h2><p>Der Bot legt die Rolle mit den gewaehlten Berechtigungen an. Neue Rollen landen ganz unten in der Rollenliste.</p></div>' +
      '<button class="btn btn-ghost btn-sm" data-action="create-role">Rolle erstellen</button></div><div class="fields">' +
      '<div class="field"><label>Name</label><input class="input" id="role-name" maxlength="100" placeholder="Neue Rolle"></div>' +
      '<div class="field"><label>Farbe</label><div class="color-row"><input type="color" id="role-color" value="#5b7cfa"></div></div>' +
      '<div class="field full"><label>Berechtigungen</label><select class="input" id="role-preset">' +
      '<option value="member">Standard (schreiben, sprechen, Reaktionen, Dateien)</option>' +
      '<option value="support">Support (Standard plus Nachrichten verwalten, Mitglieder verschieben und stummschalten)</option>' +
      '<option value="moderator">Moderation (Support plus Kicken, Bannen, Timeout, Audit-Log)</option>' +
      '<option value="admin">Administrator (alle Rechte)</option>' +
      '<option value="none">Keine Berechtigungen</option>' +
      '</select></div>' +
      opt('role-hoist', 'Getrennt anzeigen', 'Mitglieder mit dieser Rolle erscheinen separat in der Mitgliederliste', false) +
      opt('role-mention', 'Erwaehnbar', 'Jeder darf die Rolle mit @ erwaehnen', false) +
      '</div></div>';
    $('#view').innerHTML = html;
  }

  var TYPES = [
    { id: 'community', title: 'Community-Server', text: 'Fuer Freundeskreise, Gaming-Gruppen und grosse Communities.' },
    { id: 'shop', title: 'Shop-Server', text: 'Zum Verkaufen: Produktkanaele fuer Streaming, Musik, KI-Tools, Gaming und mehr, Bestell-Tickets und Bewertungen.' },
    { id: 'rp', title: 'Roleplay-Server', text: 'Fuer Roblox- oder FiveM-RP mit Fraktionen, Funkkanaelen und Bewerbungen.' },
  ];
  var VARIANTS = {
    community: [
      { id: 's', title: 'Klein', text: 'Bis ca. 50 Mitglieder. Wenige Kanaele, kleines Team.' },
      { id: 'm', title: 'Mittel', text: 'Bis ca. 500 Mitglieder. Mehr Kanaele, Supporter und VIP-Rolle.' },
      { id: 'l', title: 'Gross', text: 'Ab 500 Mitglieder. Volle Team-Struktur, Events, Umfragen, mehr Sprachkanaele.' },
    ],
    rp: [
      { id: 'roblox', title: 'Roblox RP', text: 'Polizei, Rettungsdienst, Feuerwehr, Spiel-Link und Sessions.' },
      { id: 'fivem', title: 'FiveM RP', text: 'Whitelist-System, LSPD, EMS, Mechaniker, Justiz und Connect-Kanal.' },
    ],
  };

  function choiceCards(list, attr) {
    return '<div class="grid choice-grid">' + list.map(function (c) {
      return '<button class="choice glass" ' + attr + '="' + c.id + '"><h3>' + esc(c.title) + '</h3><p>' + esc(c.text) + '</p></button>';
    }).join('') + '</div>';
  }

  function renderWizard() {
    var w = state.wizard;
    var head = function (title, desc, back) {
      return '<div class="group glass"><div class="group-head"><div><div class="step-label">Schritt ' + w.step + ' von 3</div><h2>' + title + '</h2><p>' + desc + '</p></div>' +
        (back ? '<button class="btn btn-ghost btn-sm" data-action="wizard-back">Zurueck</button>' : '') + '</div>';
    };

    if (w.step === 1) {
      return head('Was fuer ein Server soll es werden?', 'Waehle eine Art. Danach siehst du genau, was erstellt wird, bevor etwas passiert.', false) +
        choiceCards(TYPES, 'data-wizard-type') + '</div>';
    }
    if (w.step === 2) {
      var q = w.type === 'community' ? 'Wie gross ist dein Server?' : 'Fuer welches Spiel?';
      return head(q, 'Davon haengt ab, wie viele Kanaele und Rollen angelegt werden.', true) + choiceCards(VARIANTS[w.type], 'data-wizard-variant') + '</div>';
    }

    var p = w.preview;
    if (!p) return head('Vorschau wird geladen ...', '', true) + '</div>';

    function opt(key, label, hint, on) {
      return '<div class="field full"><label class="toggle-row"><div><div class="label">' + label + '</div><div class="hint">' + hint + '</div></div>' +
        '<span class="switch"><input type="checkbox" data-setup="' + key + '"' + (on ? ' checked' : '') + '><span class="slider"></span></span></label></div>';
    }

    var rolesHtml = '<div class="preview-roles">' + p.roles.map(function (r) {
      return '<span class="chip checked" style="cursor:default"><span class="swatch" style="background:' + esc(r.color) + '"></span>' + esc(r.name) + '<span class="perm">' + esc(r.perms) + '</span></span>';
    }).join('') + '</div>';

    var catsHtml = '<div class="preview-cats">' + p.categories.map(function (c) {
      return '<div class="preview-cat"><div class="preview-cat-head"><span>' + esc(c.name) + '</span><span class="tag">' + esc(c.access) + '</span></div>' +
        (c.channels.length ? c.channels.map(function (ch) {
          return '<div class="preview-ch"><span>' + (ch.type === 'voice' ? 'Sprache: ' : '# ') + esc(ch.name) + '</span><span class="tag">' + esc(ch.access) + '</span></div>';
        }).join('') : '<div class="preview-ch hint">Hier landen die Tickets</div>') + '</div>';
    }).join('') + '</div>';

    var count = p.categories.reduce(function (a, c) { return a + c.channels.length; }, 0);

    return head(esc(p.title), p.roles.length + ' Rollen mit Berechtigungen, ' + p.categories.length + ' Kategorien und ' + count + ' Kanaele mit Zugriffsrechten. Vorhandene Rollen und Kanaele mit gleichem Namen werden wiederverwendet, geloescht wird nichts.', true) +
      '<div class="section-title" style="margin-top:6px">Rollen</div>' + rolesHtml +
      '<div class="section-title" style="margin-top:22px">Kategorien und Kanaele</div>' + catsHtml +
      '<div class="fields" style="margin-top:22px">' +
      opt('configure', 'Module automatisch einrichten', 'Willkommen, Auto-Rollen, Tickets und Sicherheit werden mit den neuen Kanaelen und Rollen verknuepft', true) +
      opt('sendPanel', 'Ticket-Panel senden', 'Postet das passende Ticket-Panel', true) +
      opt('updatePerms', 'Berechtigungen vorhandener Rollen und Kanaele ueberschreiben', 'Nur einschalten, wenn bereits gleichnamige Rollen oder Kanaele existieren und sie die Vorlagen-Rechte bekommen sollen', false) +
      '</div><div style="display:flex;justify-content:flex-end;margin-top:20px"><button class="btn btn-primary" data-action="run-setup">' + icon('setup') + 'Setup starten</button></div></div>';
  }

  function loadPreview() {
    state.wizard.preview = null;
    renderSetup();
    api('/api/guilds/' + state.guildId + '/setup/preview', { method: 'POST', body: { type: state.wizard.type, variant: state.wizard.variant } })
      .then(function (p) { state.wizard.preview = p; renderSetup(); })
      .catch(function (err) { toast(err.message, 'error'); });
  }

  function setupFlag(key) {
    var el = $('[data-setup="' + key + '"]');
    return !!(el && el.checked);
  }

  function afterSetup(res, message) {
    state.data = res.data;
    resetDrafts(true);
    renderSidebar();
    renderSetup();
    toast(message, 'success');
  }

  function runSetup(btn) {
    var body = { type: state.wizard.type, variant: state.wizard.variant };
    ['configure', 'sendPanel', 'updatePerms'].forEach(function (k) { body[k] = setupFlag(k); });
    if (!confirm('Server-Setup "' + state.wizard.preview.title + '" jetzt ausfuehren? Rollen und Kanaele werden auf dem Server erstellt.')) return;
    btn.disabled = true;
    btn.textContent = 'Laeuft ...';
    api('/api/guilds/' + state.guildId + '/setup/template', { method: 'POST', body: body })
      .then(function (res) {
        var r = res.report;
        state.wizard = { step: 1, type: null, variant: null, preview: null };
        afterSetup(res, 'Setup fertig: ' + r.created.length + ' erstellt, ' + r.existing.length + ' schon vorhanden.');
        if (r.missingPerms.length) toast('Dem Bot fehlen Rechte, um alle Berechtigungen zu vergeben. Lade ihn mit Administrator-Rechten neu ein.', 'error');
        if (r.errors.length) toast('Fehler: ' + r.errors.slice(0, 3).join(' | '), 'error');
      })
      .catch(function (err) {
        toast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Setup starten';
      });
  }

  function createChannel(btn) {
    var body = {
      name: $('#ch-name').value,
      type: $('#ch-type').value,
      parentId: $('#ch-parent').value,
      private: setupFlag('ch-private'),
      readOnly: setupFlag('ch-readonly'),
      roles: Array.prototype.map.call(document.querySelectorAll('#ch-roles input:checked'), function (i) { return i.value; }),
    };
    if (!body.name.trim()) return toast('Bitte einen Namen eingeben.', 'error');
    btn.disabled = true;
    api('/api/guilds/' + state.guildId + '/setup/channel', { method: 'POST', body: body })
      .then(function (res) { afterSetup(res, 'Kanal "' + res.name + '" erstellt.'); })
      .catch(function (err) { toast(err.message, 'error'); btn.disabled = false; });
  }

  function createRole(btn) {
    var body = {
      name: $('#role-name').value,
      color: $('#role-color').value,
      preset: $('#role-preset').value,
      hoist: setupFlag('role-hoist'),
      mentionable: setupFlag('role-mention'),
    };
    if (!body.name.trim()) return toast('Bitte einen Namen eingeben.', 'error');
    btn.disabled = true;
    api('/api/guilds/' + state.guildId + '/setup/role', { method: 'POST', body: body })
      .then(function (res) { afterSetup(res, 'Rolle "' + res.name + '" erstellt.'); })
      .catch(function (err) { toast(err.message, 'error'); btn.disabled = false; });
  }

  // ---------- Formular-Felder ----------
  function channelOptions(type, value) {
    var list = state.data.channels.filter(function (c) { return c.type === type; });
    var empty = type === 'category' ? 'Keine Kategorie' : 'Kein Kanal';
    // Gleichnamige Kanaele mit Kategorie unterscheidbar machen
    var seen = {};
    list.forEach(function (c) { seen[c.name] = (seen[c.name] || 0) + 1; });
    return '<option value="">' + empty + '</option>' + list.map(function (c) {
      var extra = seen[c.name] > 1 ? '  (' + (c.parent || 'ohne Kategorie') + ')' : '';
      return '<option value="' + c.id + '"' + (c.id === value ? ' selected' : '') + '>' + (type === 'text' ? '# ' : '') + esc(c.name + extra) + '</option>';
    }).join('');
  }

  var REPEATERS = {};

  function renderField(f, value) {
    var attrs = 'data-path="' + f.path + '" data-type="' + f.type + '"';
    var hint = f.hint ? '<div class="hint">' + f.hint + '</div>' : '';
    var cls = 'field' + (f.full ? ' full' : '');
    var inner = '';

    switch (f.type) {
      case 'toggle':
        return '<div class="' + cls + '"><label class="toggle-row"><div><div class="label">' + esc(f.label) + '</div>' + hint + '</div>' +
          '<span class="switch"><input type="checkbox" ' + attrs + (value ? ' checked' : '') + '><span class="slider"></span></span></label></div>';
      case 'text':
        inner = '<input class="input" type="text" ' + attrs + ' value="' + esc(value) + '">';
        break;
      case 'number':
        inner = '<input class="input" type="number" min="0" ' + attrs + ' value="' + esc(value) + '">';
        break;
      case 'textarea':
        inner = '<textarea class="input" ' + attrs + '>' + esc(value) + '</textarea>';
        break;
      case 'list':
        inner = '<textarea class="input" ' + attrs + ' placeholder="' + esc(f.placeholder || 'tenor.com') + '">' + esc((value || []).join('\n')) + '</textarea>';
        break;
      case 'color':
        inner = '<div class="color-row"><input type="color" ' + attrs + ' value="' + esc(value || '#5b7cfa') + '"><input class="input" type="text" data-color-text="' + f.path + '" value="' + esc(value) + '" maxlength="7"></div>';
        break;
      case 'channel':
        inner = '<select class="input" ' + attrs + '>' + channelOptions('text', value) + '</select>';
        break;
      case 'category':
        inner = '<select class="input" ' + attrs + '>' + channelOptions('category', value) + '</select>';
        break;
      case 'voice':
        inner = '<select class="input" ' + attrs + '>' + channelOptions('voice', value) + '</select>';
        break;
      case 'anychannel':
        inner = '<select class="input" ' + attrs + '><option value="">Kein Kanal</option>' + state.data.channels.filter(function (c) { return c.type === 'voice' || c.type === 'text'; }).map(function (c) {
          return '<option value="' + c.id + '"' + (c.id === value ? ' selected' : '') + '>' + (c.type === 'voice' ? 'Sprache: ' : '# ') + esc(c.name) + '</option>';
        }).join('') + '</select>';
        break;
      case 'select':
        inner = '<select class="input" ' + attrs + '>' + f.options.map(function (o) {
          return '<option value="' + o.value + '"' + (o.value === value ? ' selected' : '') + '>' + esc(o.label) + '</option>';
        }).join('') + '</select>';
        break;
      case 'role':
        var roleOpts = state.data.roles.filter(function (r) { return !r.managed; });
        inner = '<select class="input" ' + attrs + '><option value="">Keine Rolle</option>' + roleOpts.map(function (r) {
          var dis = f.assignableOnly && !r.assignable;
          return '<option value="' + r.id + '"' + (r.id === value ? ' selected' : '') + (dis ? ' disabled' : '') + '>' + esc(r.name) + (dis ? ' (zu hoch fuer den Bot)' : '') + '</option>';
        }).join('') + '</select>';
        break;
      case 'channels':
        var selCh = value || [];
        var textCh = state.data.channels.filter(function (c) { return c.type === 'text'; });
        inner = '<div class="chips" ' + attrs + '>' + (textCh.length ? textCh.map(function (c) {
          var on = selCh.indexOf(c.id) !== -1;
          return '<label class="chip' + (on ? ' checked' : '') + '"><input type="checkbox" value="' + c.id + '"' + (on ? ' checked' : '') + '># ' + esc(c.name) + '</label>';
        }).join('') : '<span class="empty">Keine Kanaele vorhanden.</span>') + '</div>';
        break;
      case 'repeater':
        REPEATERS[f.path] = f;
        var items = value || [];
        inner = '<div class="repeater">' + items.map(function (item, i) {
          return '<div class="rep-item"><div class="rep-head"><span>' + esc(f.itemTitle(item, i)) + '</span><div class="rep-actions">' +
            (f.itemAction ? '<button class="btn btn-ghost btn-sm" data-action="' + f.itemAction.id + '" data-index="' + i + '">' + icon('send') + f.itemAction.label + '</button>' : '') +
            '<button class="icon-btn" title="Entfernen" data-action="rep-remove" data-rep="' + f.path + '" data-index="' + i + '">' + icon('trash') + '</button>' +
            '</div></div><div class="fields">' + f.fields.map(function (sub) {
              return renderField(Object.assign({}, sub, { path: f.path + '.' + i + '.' + sub.path }), item[sub.path]);
            }).join('') + '</div></div>';
        }).join('') +
          (items.length ? '' : '<div class="hint">Noch keine Eintraege.</div>') +
          (items.length < (f.max || 25) ? '<button class="btn btn-ghost btn-sm" data-action="rep-add" data-rep="' + f.path + '">' + esc(f.addLabel) + '</button>' : '') +
          '</div>';
        return '<div class="' + cls + '">' + (f.label ? '<label>' + esc(f.label) + '</label>' : '') + inner + hint + '</div>';
      case 'roles':
        var selected = value || [];
        var roles = state.data.roles.filter(function (r) { return !r.managed; });
        inner = '<div class="chips" ' + attrs + '>' + (roles.length ? roles.map(function (r) {
          var disabled = f.assignableOnly && !r.assignable;
          var checked = selected.indexOf(r.id) !== -1;
          var color = r.color && r.color !== '#000000' ? r.color : '#6b6880';
          return '<label class="chip' + (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '"><input type="checkbox" value="' + r.id + '"' + (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '><span class="swatch" style="background:' + esc(color) + '"></span>' + esc(r.name) + '</label>';
        }).join('') : '<span class="empty">Keine Rollen vorhanden.</span>') + '</div>';
        break;
    }
    return '<div class="' + cls + '"><label>' + esc(f.label) + '</label>' + inner + hint + '</div>';
  }

  function renderSection(keepScroll) {
    if (!state.data) return;
    if (state.section === 'overview') return renderOverview();
    if (state.section === 'setup') return renderSetup();
    if (state.section === 'giveaways') return renderGiveaways();
    if (state.section === 'embed') return renderEmbed();
    if (state.section === 'stats') return renderStats();
    if (state.section === 'polls') return renderPolls();
    if (state.section === 'appearance') return renderAppearance();

    var sec = SECTIONS[state.section];
    var draft = state.draft[state.section];
    var html = '<div class="page-head"><div><h1>' + sec.title + '</h1><p>' + esc(sec.desc) + '</p></div></div>';

    state.tabs = state.tabs || {};
    var tabIdx = Math.min(state.tabs[state.section] || 0, sec.groups.length - 1);
    if (sec.groups.length > 1) html += '<div class="sec-tabs">' + sec.groups.map(function (g, i) { return '<button data-action="sec-tab" data-i="' + i + '" class="' + (i === tabIdx ? 'on' : '') + '">' + esc(g.title) + '</button>'; }).join('') + '</div>';
    sec.groups.forEach(function (g, gi) {
      if (sec.groups.length > 1 && gi !== tabIdx) return;
      html += '<div class="group glass' + (sec.groups.length > 1 ? ' tabbed' : '') + '"><div class="group-head"><div><h2>' + esc(g.title) + '</h2>' + (g.desc ? '<p>' + esc(g.desc) + '</p>' : '') + '</div>' +
        (g.action ? '<button class="btn btn-ghost btn-sm" data-action="' + g.action.id + '">' + icon('send') + g.action.label + '</button>' : '') +
        '</div><div class="fields">' + g.fields.map(function (f) { return renderField(f, getPath(draft, f.path)); }).join('') + '</div></div>';
    });

    if (sec.after) html += '<div id="after"></div>';
    var scroll = window.scrollY;
    $('#view').innerHTML = html;
    if (keepScroll) window.scrollTo(0, scroll);
    if (sec.after) sec.after($('#after'));
  }

  // ---------- Eingaben ----------
  function readValue(el) {
    var type = el.dataset.type;
    if (type === 'toggle') return el.checked;
    if (type === 'number') return Math.max(0, parseInt(el.value, 10) || 0);
    if (type === 'list') return el.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    if (type === 'roles' || type === 'channels') return Array.prototype.map.call(el.querySelectorAll('input:checked'), function (i) { return i.value; });
    return el.value;
  }

  function onInput(e) {
    var target = e.target;
    if (target.dataset.pl !== undefined) {
      state.pollDraft[target.dataset.pl] = target.type === 'checkbox' ? target.checked : target.value;
      return;
    }
    if (target.closest('#look')) return;

    if (target.dataset.em !== undefined) {
      var k = target.dataset.em;
      state.embedDraft[k] = target.type === 'checkbox' ? target.checked : target.value;
      if (k === 'color') { var ct = $('#em-color-text'); if (ct) ct.value = target.value; }
      if (target.id === 'em-color-text' && /^#[0-9a-f]{6}$/i.test(target.value)) { state.embedDraft.color = target.value; $('#em-color').value = target.value; }
      updateEmbedPreview();
      return;
    }
    if (target.dataset.gw !== undefined) {
      state.giveawayDraft[target.dataset.gw] = target.value;
      return;
    }
    if (target.dataset.quick) {
      if (e.type === 'change') quickToggle(target);
      return;
    }
    if (target.type === 'checkbox' && target.closest('.chip')) {
      target.closest('.chip').classList.toggle('checked', target.checked);
    }

    if (target.dataset.colorText) {
      var picker = $('[data-path="' + target.dataset.colorText + '"]');
      if (/^#[0-9a-f]{6}$/i.test(target.value)) {
        picker.value = target.value;
        commit(picker);
      }
      return;
    }

    var el = target.closest('[data-path]');
    if (!el || !state.data) return;

    if (el.dataset.type === 'color') {
      var text = $('[data-color-text="' + el.dataset.path + '"]');
      if (text) text.value = el.value;
    }
    commit(el);
  }

  function commit(el) {
    setPath(state.draft[state.section], el.dataset.path, readValue(el));
    state.dirty[state.section] = true;
    updateSavebar();
  }

  function updateSavebar() {
    $('#savebar').classList.toggle('show', !!state.dirty[state.section] && !!SECTIONS[state.section]);
  }

  function save() {
    var section = state.section;
    var btn = $('#save-btn');
    btn.disabled = true;
    btn.textContent = 'Speichert ...';
    var url = section === 'bot' ? '/api/bot' : '/api/guilds/' + state.guildId + '/config/' + section;
    api(url, { method: 'PUT', body: state.draft[section] })
      .then(function (res) {
        if (section === 'bot') state.botConfig = res.config;
        else state.data.config = res.config;
        state.draft[section] = clone(sourceFor(section));
        state.dirty[section] = false;
        updateSavebar();
        toast('Einstellungen gespeichert.', 'success');
      })
      .catch(function (err) { toast(err.message, 'error'); })
      .finally(function () {
        btn.disabled = false;
        btn.textContent = 'Speichern';
      });
  }

  function discard() {
    state.draft[state.section] = clone(sourceFor(state.section));
    state.dirty[state.section] = false;
    updateSavebar();
    renderSection();
  }

  function sendPanel(btn) {
    if (state.dirty.tickets) return toast('Bitte speichere zuerst deine Aenderungen.', 'error');
    btn.disabled = true;
    api('/api/guilds/' + state.guildId + '/tickets/panel', { method: 'POST' })
      .then(function () { toast('Ticket-Panel wurde gesendet.', 'success'); })
      .catch(function (err) { toast(err.message, 'error'); })
      .finally(function () { btn.disabled = false; });
  }

  function logout() {
    api('/auth/logout', { method: 'POST' }).catch(function () {}).finally(function () {
      localStorage.removeItem('qb_token');
      location.href = 'index.html';
    });
  }

  // ---------- Feature-Aktionen ----------
  function guildPath(p) { return '/api/guilds/' + state.guildId + p; }

  function simpleAction(btn, module, path, message) {
    if (module && state.dirty[module]) return toast('Bitte speichere zuerst deine Aenderungen.', 'error');
    btn.disabled = true;
    api(guildPath(path), { method: 'POST' })
      .then(function () { toast(message, 'success'); })
      .catch(function (err) { toast(err.message, 'error'); })
      .finally(function () { btn.disabled = false; });
  }

  function sendButtonRoles(btn) {
    if (state.dirty.buttonroles) return toast('Bitte speichere zuerst deine Aenderungen.', 'error');
    var panel = state.data.config.buttonroles.panels[Number(btn.dataset.index)];
    if (!panel || !panel.id) return toast('Bitte zuerst speichern.', 'error');
    btn.disabled = true;
    api(guildPath('/buttonroles/' + panel.id + '/send'), { method: 'POST' })
      .then(function (res) {
        state.data.config = res.config;
        resetDrafts(true);
        toast('Panel wurde ' + res.result + '.', 'success');
      })
      .catch(function (err) { toast(err.message, 'error'); })
      .finally(function () { btn.disabled = false; });
  }

  function repeaterChange(btn, a) {
    var f = REPEATERS[btn.dataset.rep];
    var draft = state.draft[state.section];
    var list = getPath(draft, f.path) || [];
    if (a === 'rep-add') list.push(f.newItem());
    else list.splice(Number(btn.dataset.index), 1);
    setPath(draft, f.path, list);
    state.dirty[state.section] = true;
    updateSavebar();
    renderSection(true);
  }

  function renderLeaderboard(box) {
    box.innerHTML = '<div class="group glass"><div class="group-head"><div><h2>Rangliste</h2><p>Die 100 aktivsten Mitglieder.</p></div>' +
      '<button class="btn btn-danger btn-sm" data-action="reset-levels">Alle XP zuruecksetzen</button></div><div id="lb" class="hint">Lade ...</div></div>';
    api(guildPath('/levels/leaderboard')).then(function (list) {
      var el = $('#lb');
      if (!el) return;
      if (!list.length) { el.innerHTML = 'Noch keine Eintraege.'; return; }
      el.className = 'table';
      el.innerHTML = list.map(function (e) {
        var pct = Math.round((e.current / e.needed) * 100);
        return '<div class="row"><span class="rank">' + e.rank + '</span>' + avatar(e.avatar, e.name, 'round sm') +
          '<span class="grow">' + esc(e.name) + '<span class="sub">' + e.messages + ' Nachrichten</span></span>' +
          '<span class="lvl">Level ' + e.level + '</span><div class="bar"><span style="width:' + pct + '%"></span></div><span class="xp">' + e.xp.toLocaleString('de-DE') + ' XP</span></div>';
      }).join('');
    }).catch(function (err) { var el = $('#lb'); if (el) el.textContent = err.message; });
  }

  function resetLevels(btn) {
    if (!confirm('Wirklich alle XP und Level auf diesem Server zuruecksetzen? Das kann nicht rueckgaengig gemacht werden.')) return;
    btn.disabled = true;
    api(guildPath('/levels/reset'), { method: 'POST', body: {} })
      .then(function () { toast('Alle XP wurden zurueckgesetzt.', 'success'); renderLeaderboard($('#after')); })
      .catch(function (err) { toast(err.message, 'error'); btn.disabled = false; });
  }

  function renderWarnList(box) {
    box.innerHTML = '<div class="group glass"><div class="group-head"><div><h2>Verwarnte Mitglieder</h2></div></div><div id="wl" class="hint">Lade ...</div></div>';
    api(guildPath('/warnings')).then(function (list) {
      var el = $('#wl');
      if (!el) return;
      if (!list.length) { el.innerHTML = 'Keine Verwarnungen vorhanden.'; return; }
      el.className = 'warn-list';
      el.innerHTML = list.map(function (u) {
        return '<div class="warn-user"><div class="rep-head"><span style="display:flex;align-items:center;gap:10px">' + avatar(u.avatar, u.name, 'round sm') + esc(u.name) +
          '<span class="badge">' + u.warns.length + '</span></span><button class="btn btn-danger btn-sm" data-action="clear-warns" data-user="' + u.userId + '">Alle loeschen</button></div>' +
          u.warns.map(function (w) {
            return '<div class="warn-row"><span class="grow">' + esc(w.reason) + '<span class="sub">von ' + esc(w.modTag || 'Unbekannt') + ', ' + new Date(w.at).toLocaleString('de-DE') + '</span></span>' +
              '<button class="icon-btn" title="Loeschen" data-action="del-warn" data-user="' + u.userId + '" data-warn="' + w.id + '">' + icon('trash') + '</button></div>';
          }).join('') + '</div>';
      }).join('');
    }).catch(function (err) { var el = $('#wl'); if (el) el.textContent = err.message; });
  }

  function deleteWarn(btn) {
    btn.disabled = true;
    api(guildPath('/warnings/' + btn.dataset.user + '/' + btn.dataset.warn), { method: 'DELETE' })
      .then(function () { toast('Verwarnung geloescht.', 'success'); renderWarnList($('#after')); })
      .catch(function (err) { toast(err.message, 'error'); btn.disabled = false; });
  }

  function clearWarns(btn) {
    if (!confirm('Alle Verwarnungen dieses Mitglieds loeschen?')) return;
    btn.disabled = true;
    api(guildPath('/warnings/' + btn.dataset.user), { method: 'DELETE' })
      .then(function () { toast('Verwarnungen geloescht.', 'success'); renderWarnList($('#after')); })
      .catch(function (err) { toast(err.message, 'error'); btn.disabled = false; });
  }

  // ---------- Giveaways ----------
  function channelSelect(attr, value) {
    return '<select class="input" ' + attr + '>' + channelOptions('text', value) + '</select>';
  }

  function renderGiveaways() {
    var d = state.giveawayDraft;
    var roles = state.data.roles.filter(function (r) { return !r.managed; });
    $('#view').innerHTML =
      '<div class="page-head"><div><h1>Giveaways</h1><p>Starte Giveaways mit Teilnahme-Button. Der Bot lost automatisch aus, wenn die Zeit abgelaufen ist.</p></div></div>' +
      '<div class="group glass"><div class="group-head"><div><h2>Neues Giveaway</h2></div>' +
      '<button class="btn btn-primary btn-sm" data-action="gw-start">' + icon('giveaways') + 'Giveaway starten</button></div><div class="fields">' +
      '<div class="field"><label>Preis</label><input class="input" data-gw="prize" maxlength="200" placeholder="Zum Beispiel Discord Nitro" value="' + esc(d.prize) + '"></div>' +
      '<div class="field"><label>Kanal</label>' + channelSelect('data-gw="channelId"', d.channelId) + '</div>' +
      '<div class="field full"><label>Beschreibung (optional)</label><textarea class="input" data-gw="description" maxlength="1000">' + esc(d.description) + '</textarea></div>' +
      '<div class="field"><label>Anzahl Gewinner</label><input class="input" type="number" min="1" max="20" data-gw="winners" value="' + esc(d.winners) + '"></div>' +
      '<div class="field"><label>Dauer</label><div class="color-row"><input class="input" type="number" min="1" data-gw="duration" value="' + esc(d.duration) + '">' +
      '<select class="input" data-gw="unit"><option value="1"' + (d.unit === '1' ? ' selected' : '') + '>Minuten</option><option value="60"' + (d.unit === '60' ? ' selected' : '') + '>Stunden</option><option value="1440"' + (d.unit === '1440' ? ' selected' : '') + '>Tage</option></select></div></div>' +
      '<div class="field"><label>Benoetigte Rolle (optional)</label><select class="input" data-gw="requiredRoleId"><option value="">Jeder darf teilnehmen</option>' +
      roles.map(function (r) { return '<option value="' + r.id + '"' + (r.id === d.requiredRoleId ? ' selected' : '') + '>' + esc(r.name) + '</option>'; }).join('') + '</select></div>' +
      '</div></div>' +
      '<div class="group glass"><div class="group-head"><div><h2>Alle Giveaways</h2></div></div><div id="gl" class="hint">Lade ...</div></div>';
    loadGiveaways();
  }

  function loadGiveaways() {
    api(guildPath('/giveaways')).then(function (list) {
      var el = $('#gl');
      if (!el) return;
      if (!list.length) { el.innerHTML = 'Noch keine Giveaways.'; return; }
      el.className = 'warn-list';
      el.innerHTML = list.map(function (g) {
        var status = g.ended
          ? '<span class="badge">Beendet</span>'
          : '<span class="badge on">Laeuft bis ' + new Date(g.endsAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + '</span>';
        var buttons = g.ended
          ? '<button class="btn btn-ghost btn-sm" data-action="gw-reroll" data-id="' + g.id + '">Neu auslosen</button><button class="icon-btn" title="Aus Liste entfernen" data-action="gw-delete" data-id="' + g.id + '">' + icon('trash') + '</button>'
          : '<button class="btn btn-ghost btn-sm" data-action="gw-end" data-id="' + g.id + '">Jetzt beenden</button>';
        return '<div class="warn-user"><div class="rep-head"><span class="grow">' + esc(g.prize) +
          '<span class="sub">' + g.entrantCount + ' Teilnehmer, ' + g.winners + ' Gewinner' + (g.ended && g.winnerIds.length ? ', gewonnen: ' + g.winnerIds.length : '') + '</span></span>' +
          '<span style="display:flex;gap:8px;align-items:center">' + status + buttons + '</span></div></div>';
      }).join('');
    }).catch(function (err) { var el = $('#gl'); if (el) el.textContent = err.message; });
  }

  function startGiveaway(btn) {
    var d = state.giveawayDraft;
    if (!d.prize.trim()) return toast('Bitte einen Preis angeben.', 'error');
    if (!d.channelId) return toast('Bitte einen Kanal auswaehlen.', 'error');
    var body = {
      channelId: d.channelId, prize: d.prize, description: d.description, winners: Number(d.winners) || 1,
      durationMinutes: (Number(d.duration) || 1) * Number(d.unit), requiredRoleId: d.requiredRoleId,
    };
    btn.disabled = true;
    api(guildPath('/giveaways'), { method: 'POST', body: body })
      .then(function () {
        toast('Giveaway gestartet.', 'success');
        state.giveawayDraft.prize = '';
        state.giveawayDraft.description = '';
        renderGiveaways();
      })
      .catch(function (err) { toast(err.message, 'error'); btn.disabled = false; });
  }

  function giveawayAction(btn, a) {
    var id = btn.dataset.id;
    var map = { 'gw-end': ['/end', 'POST', 'Giveaway beendet.'], 'gw-reroll': ['/reroll', 'POST', 'Neu ausgelost.'], 'gw-delete': ['', 'DELETE', 'Aus der Liste entfernt.'] };
    var m = map[a];
    btn.disabled = true;
    api(guildPath('/giveaways/' + id + m[0]), { method: m[1] })
      .then(function () { toast(m[2], 'success'); loadGiveaways(); })
      .catch(function (err) { toast(err.message, 'error'); btn.disabled = false; });
  }

  // ---------- Embed-Sender ----------
  function renderEmbed() {
    var d = state.embedDraft;
    function field(k, label, type, extra) {
      if (type === 'textarea') return '<div class="field full"><label>' + label + '</label><textarea class="input" data-em="' + k + '" ' + (extra || '') + '>' + esc(d[k]) + '</textarea></div>';
      return '<div class="field' + (extra === 'full' ? ' full' : '') + '"><label>' + label + '</label><input class="input" data-em="' + k + '" value="' + esc(d[k]) + '"></div>';
    }
    function tog(k, label, hint) {
      return '<div class="field"><label class="toggle-row"><div><div class="label">' + label + '</div><div class="hint">' + hint + '</div></div><span class="switch"><input type="checkbox" data-em="' + k + '"' + (d[k] ? ' checked' : '') + '><span class="slider"></span></span></label></div>';
    }
    $('#view').innerHTML =
      '<div class="page-head"><div><h1>Embed-Sender</h1><p>Erstelle Ankuendigungen und Infos als Embed und sende sie direkt in einen Kanal.</p></div></div>' +
      '<div class="embed-layout"><div class="group glass"><div class="group-head"><div><h2>Inhalt</h2></div>' +
      '<button class="btn btn-primary btn-sm" data-action="em-send">' + icon('send') + 'Senden</button></div><div class="fields">' +
      '<div class="field full"><label>Kanal</label>' + channelSelect('data-em="channelId"', d.channelId) + '</div>' +
      field('content', 'Nachricht ueber dem Embed (optional)', 'textarea', 'style="min-height:60px" maxlength="2000"') +
      field('title', 'Titel', 'text', 'full') +
      field('description', 'Text', 'textarea', 'style="min-height:140px" maxlength="4000"') +
      '<div class="field"><label>Farbe</label><div class="color-row"><input type="color" id="em-color" data-em="color" value="' + esc(d.color) + '"><input class="input" id="em-color-text" data-em="color" maxlength="7" value="' + esc(d.color) + '"></div></div>' +
      field('footer', 'Fusszeile') +
      field('image', 'Bild-URL (https)') +
      field('thumbnail', 'Vorschaubild-URL (https)') +
      tog('timestamp', 'Zeitstempel', 'Zeigt Datum und Uhrzeit an') +
      tog('allowPings', 'Erwaehnungen erlauben', 'Sonst werden @everyone und Rollen nicht angepingt') +
      '</div></div><div><div class="section-title">Vorschau</div><div class="dc-preview" id="em-preview"></div></div></div>';
    updateEmbedPreview();
  }

  function md(text) {
    return esc(text)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/__(.+?)__/g, '<u>$1</u>')
      .replace(/\*(.+?)\*/g, '<i>$1</i>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
  }

  function updateEmbedPreview() {
    var el = $('#em-preview');
    if (!el) return;
    var d = state.embedDraft;
    var name = 'QuantomBot';
    var hasEmbed = d.title || d.description;
    var safeUrl = function (u) { return /^https:\/\/\S+$/i.test(u || '') ? esc(u) : ''; };
    el.innerHTML =
      '<div class="dc-msg"><div class="dc-avatar">Q</div><div class="dc-body"><div class="dc-name">' + name + ' <span class="dc-bot">BOT</span><span class="dc-time">Heute</span></div>' +
      (d.content ? '<div class="dc-content">' + md(d.content) + '</div>' : '') +
      (hasEmbed ? '<div class="dc-embed" style="border-color:' + esc(d.color) + '"><div class="dc-embed-main"><div>' +
        (d.title ? '<div class="dc-title">' + esc(d.title) + '</div>' : '') +
        (d.description ? '<div class="dc-desc">' + md(d.description) + '</div>' : '') + '</div>' +
        (safeUrl(d.thumbnail) ? '<img class="dc-thumb" src="' + safeUrl(d.thumbnail) + '" alt="">' : '') + '</div>' +
        (safeUrl(d.image) ? '<img class="dc-image" src="' + safeUrl(d.image) + '" alt="">' : '') +
        ((d.footer || d.timestamp) ? '<div class="dc-footer">' + esc(d.footer) + (d.footer && d.timestamp ? ' - ' : '') + (d.timestamp ? new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '') + '</div>' : '') +
        '</div>' : '') +
      (!d.content && !hasEmbed ? '<div class="hint">Noch leer. Fuell links Titel oder Text aus.</div>' : '') +
      '</div></div>';
  }

  function sendEmbed(btn) {
    var d = state.embedDraft;
    if (!d.channelId) return toast('Bitte einen Kanal auswaehlen.', 'error');
    btn.disabled = true;
    api(guildPath('/embed'), { method: 'POST', body: d })
      .then(function () { toast('Embed wurde gesendet.', 'success'); })
      .catch(function (err) { toast(err.message, 'error'); })
      .finally(function () { btn.disabled = false; });
  }

  // ---------- Seitenkopf mit Icon und Topbar ----------
  function decorate() {
    var head = $('#view .page-head');
    var id = state.guildId ? state.section : 'overview';
    if (head && !head.classList.contains('ph')) {
      head.classList.add('ph');
      head.insertAdjacentHTML('afterbegin', '<span class="ibox" style="--c:' + (NAV_COLOR[id] || '#fff') + '">' + icon(ICON[id] ? id : 'overview') + '</span>');
      var p = head.querySelector('p');
      if (!p && PAGE_DESC[id]) head.children[1].insertAdjacentHTML('beforeend', '<p>' + esc(PAGE_DESC[id]) + '</p>');
    }
    var title = !state.guildId ? 'Serverauswahl' : (CUSTOM_PAGES[id] || (SECTIONS[id] && SECTIONS[id].title) || 'Dashboard');
    var desc = !state.guildId ? '' : (PAGE_DESC[id] || (SECTIONS[id] && SECTIONS[id].desc) || '');
    if (desc.length > 70) desc = desc.slice(0, desc.indexOf('.') > 10 && desc.indexOf('.') < 70 ? desc.indexOf('.') : 67) + (desc.indexOf('.') > 10 && desc.indexOf('.') < 70 ? '' : '...');
    $('#top-title').innerHTML = icon(ICON[id] ? id : 'overview') + esc(title) + (desc ? '<small>' + esc(desc) + '</small>' : '');
    var g = state.data && state.data.guild, u = state.user;
    $('#top-chips').innerHTML =
      (g ? '<span class="tchip"><span class="dot"></span>Bot aktiv</span><span class="tchip">' + icon('users') + Number(g.memberCount).toLocaleString('de-DE') + '</span>' : '') +
      (state.guildId ? '<a class="tchip" href="#/' + state.guildId + '/stats" title="Statistik">' + icon('stats') + '</a><a class="tchip" href="#/' + state.guildId + '/appearance" title="Aussehen">' + icon('appearance') + '</a>' : '');
  }
  new MutationObserver(decorate).observe($('#view'), { childList: true });

  // ---------- Diagramm-Helfer ----------
  var SERIES = { a: '#338ced', b: '#e76624' };
  var ACCENT_LINE = '#9d8cf5';
  var HEAT = ['#14141b', '#0e3d7e', '#0f4a96', '#1757ac', '#1b64be', '#2370cd', '#257de0', '#338ced', '#519ced', '#84b9f3'];
  function fmt(n) { return Number(n || 0).toLocaleString('de-DE'); }
  function dLabel(iso) { var p = iso.split('-'); return p[2] + '.' + p[1] + '.'; }
  function niceMax(v) { if (v <= 4) return 4; var p = Math.pow(10, Math.floor(Math.log10(v))); var n = Math.ceil(v / p); n = n <= 2 ? 2 : n <= 5 ? 5 : 10; return n * p; }
  var W = 600, H = 200, PL = 40, PR = 8, PT = 8, PB = 24;
  function size(wide) { W = wide ? 1100 : 600; H = wide ? 240 : 200; }
  function frame(max, days, minV) {
    minV = minV || 0;
    var ih = H - PT - PB, out = '<g class="grid">';
    for (var i = 0; i <= 4; i++) {
      var y = PT + ih - (ih * i) / 4, val = minV + ((max - minV) * i) / 4;
      out += '<line x1="' + PL + '" x2="' + (W - PR) + '" y1="' + y + '" y2="' + y + '"/>';
      out += '<text class="ax" x="' + (PL - 6) + '" y="' + (y + 3.5) + '" text-anchor="end" fill="#8b8b96" font-size="10.5">' + fmt(Math.round(val)) + '</text>';
    }
    out += '</g><g class="axis">';
    var step = Math.ceil(days.length / 6);
    days.forEach(function (d, i) {
      if (i % step && i !== days.length - 1) return;
      if (i === days.length - 1 && i % step && i % step < step / 2 + 1) return;
      var x = PL + ((W - PL - PR) * (i + .5)) / days.length;
      out += '<text x="' + x + '" y="' + (H - 6) + '" text-anchor="middle">' + dLabel(d.date) + '</text>';
    });
    return out + '</g><line class="base" x1="' + PL + '" x2="' + (W - PR) + '" y1="' + (H - PB) + '" y2="' + (H - PB) + '"/>';
  }
  function tipAttr(html) { return ' data-tip="' + esc(html) + '"'; }
  function barChart(days, keys) {
    size(false);
    var max = niceMax(Math.max.apply(null, days.map(function (d) { return Math.max.apply(null, keys.map(function (k) { return d[k[0]]; })); })) || 1);
    var cw = (W - PL - PR) / days.length, ih = H - PT - PB, gap = 2;
    var bw = Math.max(2, Math.min(18, (cw - 4) / keys.length - gap));
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(keys.map(function (k) { return k[1]; }).join(', ')) + ' pro Tag">' + frame(max, days);
    days.forEach(function (d, i) {
      var x0 = PL + cw * i + (cw - (bw + gap) * keys.length + gap) / 2;
      keys.forEach(function (k, j) {
        var h = (d[k[0]] / max) * ih, x = x0 + j * (bw + gap), y = PT + ih - h;
        if (h > 0) svg += '<path d="M' + x + ',' + (PT + ih) + 'V' + (y + Math.min(4, h)) + 'q0,-' + Math.min(4, h) + ' ' + Math.min(4, bw / 2) + ',-' + Math.min(4, h) + 'H' + (x + bw - Math.min(4, bw / 2)) + 'q' + Math.min(4, bw / 2) + ',0 ' + Math.min(4, bw / 2) + ',' + Math.min(4, h) + 'V' + (PT + ih) + 'Z" fill="' + k[2] + '"/>';
      });
      var tip = '<b>' + dLabel(d.date) + '</b>' + keys.map(function (k) { return '<i style="background:' + k[2] + '"></i>' + k[1] + ': ' + fmt(d[k[0]]); }).join('<br>');
      svg += '<rect x="' + (PL + cw * i) + '" y="' + PT + '" width="' + cw + '" height="' + ih + '" fill="transparent"' + tipAttr(tip) + '/>';
    });
    return svg + '</svg>';
  }
  function lineChart(days, key, label, color, compact) {
    size(!compact);
    if (compact) H = 230;
    var vals = days.map(function (d) { return d[key]; });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var pad = Math.max(2, Math.ceil((hi - lo) * 0.15));
    var minV = Math.max(0, Math.floor((lo - pad) / 5) * 5), max = Math.ceil((hi + pad) / 5) * 5;
    if (max === minV) max = minV + 5;
    var cw = (W - PL - PR) / days.length, ih = H - PT - PB;
    var pts = days.map(function (d, i) { return [PL + cw * (i + .5), PT + ih - ((d[key] - minV) / (max - minV)) * ih]; });
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + ' pro Tag">' + frame(max, days, minV);
    svg += '<path d="M' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join('L') + 'L' + pts[pts.length - 1][0] + ',' + (PT + ih) + 'L' + pts[0][0] + ',' + (PT + ih) + 'Z" fill="' + color + '" opacity=".12"/>';
    svg += '<polyline points="' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    var lp = pts[pts.length - 1];
    svg += '<circle cx="' + lp[0] + '" cy="' + lp[1] + '" r="4" fill="' + color + '" stroke="#0a0a0c" stroke-width="2"/>';
    days.forEach(function (d, i) { svg += '<rect x="' + (PL + cw * i) + '" y="' + PT + '" width="' + cw + '" height="' + ih + '" fill="transparent"' + tipAttr('<b>' + dLabel(d.date) + '</b><i style="background:' + color + '"></i>' + label + ': ' + fmt(d[key])) + '/>'; });
    return svg + '</svg>';
  }
  var tipEl = null;
  document.addEventListener('mousemove', function (e) {
    var t = e.target.closest && e.target.closest('[data-tip]');
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'vtip'; document.body.appendChild(tipEl); }
    if (!t) { tipEl.style.display = 'none'; return; }
    tipEl.innerHTML = t.getAttribute('data-tip');
    tipEl.style.display = 'block';
    var x = e.clientX + 14, y = e.clientY + 14, r = tipEl.getBoundingClientRect();
    if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
  });

  // ---------- Statistik ----------
  function renderStats() {
    var days = state.statsDays;
    $('#view').innerHTML = '<div class="page-head"><div><h1>Statistik</h1><p>Aktivitaet und Wachstum deines Servers</p></div></div><div class="loader"><div class="spinner"></div><span>Lade Statistik ...</span></div>';
    api(guildPath('/stats?days=' + days)).then(function (st) {
      if (state.section !== 'stats') return;
      var D = st.days, sum = function (k) { return D.reduce(function (a, d) { return a + d[k]; }, 0); };
      var first = D[0].members, last = D[D.length - 1].members, delta = last - first;
      var kpis = [
        ['Mitglieder', fmt(st.memberCount), (delta >= 0 ? '+' : '') + fmt(delta) + ' in ' + days + ' Tagen'],
        ['Nachrichten', fmt(sum('messages')), 'ca. ' + fmt(Math.round(sum('messages') / days)) + ' pro Tag'],
        ['Beitritte', fmt(sum('joins')), fmt(sum('leaves')) + ' Austritte'],
        ['Tickets', fmt(sum('tickets')), fmt(st.totals.ticketsCreated) + ' insgesamt'],
        ['Moderation', fmt(sum('warnings') + sum('security')), fmt(sum('warnings')) + ' Verwarnungen, ' + fmt(sum('security')) + ' Sicherheit'],
        ['Verifiziert', fmt(sum('verified')), fmt(st.totals.verified) + ' insgesamt'],
      ];
      var maxCh = st.topChannels.length ? st.topChannels[0].count : 1;
      var maxA = Math.max.apply(null, st.activity) || 1;
      var WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
      var heat = '<div class="heat"><span></span>' + Array.apply(null, Array(24)).map(function (_, h) { return '<span style="text-align:center">' + (h % 3 ? '' : h) + '</span>'; }).join('');
      WD.forEach(function (w, wi) {
        heat += '<span class="hl">' + w + '</span>';
        for (var h = 0; h < 24; h++) {
          var v = st.activity[wi * 24 + h], idx = v ? Math.max(1, Math.ceil((v / maxA) * (HEAT.length - 1))) : 0;
          heat += '<span class="cell" style="background:' + HEAT[idx] + '"' + tipAttr('<b>' + w + ', ' + h + ':00 bis ' + (h + 1) + ':00</b>' + fmt(v) + ' Nachrichten') + '></span>';
        }
      });
      heat += '</div>';
      var note = st.tracked < 2 ? '<div class="glass group" style="margin-bottom:14px"><p class="hint" style="margin:0">Die Statistik sammelt Daten erst, seit diese Version des Bots laeuft. Die Diagramme fuellen sich mit jedem Tag.</p></div>' : '';
      $('#view').innerHTML =
        '<div class="page-head"><div><h1>Statistik</h1><p>Aktivitaet und Wachstum deines Servers</p></div><div class="ph-actions range">' +
        [7, 30, 90].map(function (n) { return '<button data-action="stats-days" data-days="' + n + '" class="' + (n === days ? 'on' : '') + '">' + n + ' Tage</button>'; }).join('') + '</div></div>' + note +
        '<div class="kpis">' + kpis.map(function (k) { return '<div class="glass kpi"><div class="k">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="d">' + esc(k[2]) + '</div></div>'; }).join('') + '</div>' +
        '<div class="charts">' +
        '<div class="glass chart wide"><h3>Mitglieder</h3><div class="sub">Mitgliederzahl pro Tag</div>' + lineChart(D, 'members', 'Mitglieder', ACCENT_LINE) + '</div>' +
        '<div class="glass chart"><h3>Beitritte und Austritte</h3><div class="sub">pro Tag</div><div class="legend"><span><i style="background:' + SERIES.a + '"></i>Beitritte</span><span><i style="background:' + SERIES.b + '"></i>Austritte</span></div>' + barChart(D, [['joins', 'Beitritte', SERIES.a], ['leaves', 'Austritte', SERIES.b]]) + '</div>' +
        '<div class="glass chart"><h3>Nachrichten</h3><div class="sub">pro Tag, ohne Bots</div>' + barChart(D, [['messages', 'Nachrichten', SERIES.a]]) + '</div>' +
        '<div class="glass chart"><h3>Aktivste Kanaele</h3><div class="sub">Nachrichten im Zeitraum</div>' + (st.topChannels.length ? st.topChannels.map(function (c) { return '<div class="hbar"><span class="n"># ' + esc(c.name) + '</span><span><span class="t" style="display:block;width:' + Math.max(1, (c.count / maxCh) * 100) + '%"' + tipAttr('<b># ' + esc(c.name) + '</b>' + fmt(c.count) + ' Nachrichten') + '></span></span><span class="c">' + fmt(c.count) + '</span></div>'; }).join('') : '<p class="hint">Noch keine Daten.</p>') + '</div>' +
        '<div class="glass chart"><h3>Aktivitaet nach Uhrzeit</h3><div class="sub">alle Nachrichten seit Start, heller = mehr</div>' + heat + '</div>' +
        '</div>' +
        '<div class="glass group" style="margin-top:14px"><div class="group-head" style="margin-bottom:0;padding-bottom:0;border:0"><div><h2>Tageswerte</h2><p>Alle Zahlen als Tabelle</p></div><button class="btn btn-ghost btn-sm" data-action="stats-table">Tabelle ein/aus</button></div>' +
        '<div id="st-table" class="hidden" style="margin-top:14px;overflow-x:auto"><table class="dt"><thead><tr><th>Tag</th><th>Mitglieder</th><th>Beitritte</th><th>Austritte</th><th>Nachrichten</th><th>Tickets</th><th>Verwarnungen</th><th>Sicherheit</th><th>Verifiziert</th></tr></thead><tbody>' +
        D.slice().reverse().map(function (d) { return '<tr><td>' + dLabel(d.date) + d.date.slice(0, 4) + '</td><td>' + fmt(d.members) + '</td><td>' + fmt(d.joins) + '</td><td>' + fmt(d.leaves) + '</td><td>' + fmt(d.messages) + '</td><td>' + fmt(d.tickets) + '</td><td>' + fmt(d.warnings) + '</td><td>' + fmt(d.security) + '</td><td>' + fmt(d.verified) + '</td></tr>'; }).join('') +
        '</tbody></table></div></div>';
    }).catch(function (err) {
      $('#view').innerHTML = '<div class="page-head"><div><h1>Statistik</h1></div></div><div class="glass empty-state">' + esc(err.message) + '<p class="hint" style="margin-top:6px">Laeuft schon die neue Version des Bots? Nach dem Update den Bot neu starten.</p></div>';
    });
  }

  // ---------- Umfragen ----------
  function renderPolls() {
    var d = state.pollDraft;
    $('#view').innerHTML = '<div class="page-head"><div><h1>Umfragen</h1><p>Umfragen direkt in einen Kanal senden</p></div></div>' +
      '<div class="glass group"><div class="group-head"><div><h2>Neue Umfrage</h2><p>Nutzt die eingebauten Discord-Umfragen. Mitglieder koennen auch selbst /poll benutzen.</p></div></div><div class="fields">' +
      '<div class="field"><label>Kanal</label><select class="input" data-pl="channelId">' + channelOptions('text', d.channelId) + '</select></div>' +
      '<div class="field"><label>Laufzeit</label><select class="input" data-pl="hours">' + [[1, '1 Stunde'], [4, '4 Stunden'], [8, '8 Stunden'], [24, '1 Tag'], [72, '3 Tage'], [168, '1 Woche'], [336, '2 Wochen']].map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(d.hours) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="field full"><label>Frage</label><input class="input" data-pl="question" maxlength="300" value="' + esc(d.question) + '" placeholder="Was sollen wir als Naechstes spielen?"></div>' +
      '<div class="field full"><label>Antworten</label><textarea class="input" data-pl="answers" placeholder="Eine Antwort pro Zeile (2 bis 10)">' + esc(d.answers) + '</textarea><div class="hint">Jede Antwort hoechstens 55 Zeichen.</div></div>' +
      '<div class="field full"><label class="toggle-row"><div><div class="label">Mehrere Antworten erlauben</div></div><span class="switch"><input type="checkbox" data-pl="multi"' + (d.multi ? ' checked' : '') + '><span class="slider"></span></span></label></div>' +
      '</div><div style="display:flex;justify-content:flex-end;margin-top:18px"><button class="btn btn-primary" data-action="poll-send">' + icon('send') + 'Umfrage senden</button></div></div>';
  }
  function sendPoll(btn) {
    var d = state.pollDraft;
    if (!d.channelId) return toast('Bitte einen Kanal auswaehlen.', 'error');
    btn.disabled = true;
    api(guildPath('/polls'), { method: 'POST', body: { channelId: d.channelId, question: d.question, answers: d.answers.split('\n'), hours: Number(d.hours), multi: d.multi } })
      .then(function () { toast('Umfrage wurde gesendet.', 'success'); state.pollDraft = { channelId: d.channelId, question: '', answers: '', hours: d.hours, multi: false }; renderPolls(); })
      .catch(function (err) { toast(err.message, 'error'); btn.disabled = false; });
  }

  // ---------- Listen: Geburtstage, Erinnerungen ----------
  function listDelete(btn, path, msg, again) {
    btn.disabled = true;
    api(guildPath(path + encodeURIComponent(btn.dataset.id)), { method: 'DELETE' })
      .then(function () { toast(msg, 'success'); again($('#after')); })
      .catch(function (err) { toast(err.message, 'error'); btn.disabled = false; });
  }
  function renderBirthdays(box) {
    box.innerHTML = '<div class="glass group"><div class="group-head"><div><h2>Eingetragene Geburtstage</h2><p>Sortiert nach dem naechsten Termin</p></div></div><div id="bdl" class="hint">Lade ...</div></div>';
    api(guildPath('/birthdays')).then(function (list) {
      var el = $('#bdl'); if (!el) return;
      el.className = '';
      el.innerHTML = list.length ? list.map(function (b) {
        return '<div class="list-row">' + avatar(b.avatar, b.name, 'sm round') + '<div class="grow"><b>' + esc(b.name) + '</b><div class="hint">' + esc(b.label) + '</div></div><span class="badge' + (b.inDays === 0 ? ' on' : '') + '">' + (b.inDays === 0 ? 'Heute' : 'in ' + b.inDays + ' Tagen') + '</span><button class="icon-btn" title="Entfernen" data-action="bd-del" data-id="' + esc(b.userId) + '">' + icon('trash') + '</button></div>';
      }).join('') : '<p class="hint">Noch niemand hat seinen Geburtstag eingetragen. Befehl: /birthday setzen</p>';
    }).catch(function (err) { var el = $('#bdl'); if (el) el.textContent = err.message; });
  }
  function renderReminders(box) {
    box.innerHTML = '<div class="glass group"><div class="group-head"><div><h2>Offene Erinnerungen</h2><p>Alle Mitglieder</p></div></div><div id="rml" class="hint">Lade ...</div></div>';
    api(guildPath('/reminders')).then(function (list) {
      var el = $('#rml'); if (!el) return;
      el.className = '';
      el.innerHTML = list.length ? list.map(function (r) {
        return '<div class="list-row"><div class="grow"><b>' + esc(r.name) + '</b><div class="hint">' + esc(r.text) + '</div></div><span class="badge">' + new Date(r.at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + '</span><button class="icon-btn" title="Loeschen" data-action="rm-del" data-id="' + esc(r.id) + '">' + icon('trash') + '</button></div>';
      }).join('') : '<p class="hint">Keine offenen Erinnerungen.</p>';
    }).catch(function (err) { var el = $('#rml'); if (el) el.textContent = err.message; });
  }

  // ---------- Aussehen ----------
  function renderAppearance() {
    var L = Look.get();
    var SL = [['dark', 'Abdunkelung', 0, 100, ''], ['blur', 'Unschaerfe', 0, 30, 'px'], ['sat', 'Saettigung', 0, 200, '%'], ['glass', 'Panel-Deckkraft', 0, 100, ''], ['fx', 'Fokus X', 0, 100, ''], ['fy', 'Fokus Y', 0, 100, '']];
    var COLORS = ['#5b7cfa', '#8b5cf6', '#f740e4', '#e5384a', '#14b8a6', '#4caf7d', '#f59e0b', '#f2f2f2'];
    $('#view').innerHTML = '<div class="page-head"><div><h1>Aussehen</h1><p>Hintergrund, Farben und Bewegung fuer dein Dashboard</p></div></div>' +
      '<div class="glass group" id="look"><div class="lblx" style="margin-top:0">Hintergruende</div><div class="bgs">' +
      Object.keys(Look.PRESETS).map(function (k) { return '<div class="bgp' + (L.bg === k && !L.media ? ' on' : '') + '" data-bg="' + k + '" style="background:' + Look.PRESETS[k][1] + '">' + esc(Look.PRESETS[k][0]) + '</div>'; }).join('') + '</div>' +
      '<div class="lblx">Eigener Hintergrund</div><div style="display:flex;gap:8px;align-items:center"><label class="upl">' + icon('image') + 'Bild / GIF / Video hochladen<input type="file" id="upl" accept="image/*,video/*" hidden></label>' + (L.media ? '<button class="btn btn-ghost btn-sm" id="upl-x">Entfernen</button>' : '') + '</div><div class="hint" style="margin-top:6px">' + (L.media ? 'Eigener Hintergrund aktiv.' : 'Bis 60 MB. Bleibt nur in diesem Browser.') + '</div>' +
      '<div class="lblx">Anpassung</div><div class="opts2" data-seg="fit"><button data-v="cover">Cover</button><button data-v="contain">Contain</button></div>' +
      '<div class="lblx">Regler</div><div class="sl-grid">' + SL.map(function (x) { return '<div class="sl"><span>' + x[1] + '</span><input type="range" data-k="' + x[0] + '" data-u="' + x[4] + '" min="' + x[2] + '" max="' + x[3] + '" value="' + L[x[0]] + '"><output>' + L[x[0]] + x[4] + '</output></div>'; }).join('') + '</div>' +
      '<div class="lblx">Bewegung</div><div class="opts2" data-seg="motion"><button data-v="auto">Auto</button><button data-v="on">An</button><button data-v="off">Aus</button></div>' +
      '<div class="lblx">Akzentfarbe</div><div class="accrow"><input type="color" id="acc" value="' + esc(L.accent) + '"><code id="acc-v">' + esc(L.accent) + '</code><div class="swatches">' + COLORS.map(function (c) { return '<button data-c="' + c + '" class="' + (L.accent.toLowerCase() === c ? 'on' : '') + '" style="background:' + c + '" aria-label="' + c + '"></button>'; }).join('') + '</div></div>' +
      '<div style="margin-top:22px"><button class="btn btn-ghost btn-sm" id="look-reset">Zuruecksetzen</button></div></div>';
    var root = $('#look');
    root.querySelectorAll('[data-seg]').forEach(function (seg) { seg.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', L[seg.dataset.seg] === b.dataset.v); }); });
    root.addEventListener('click', function (e) {
      var bg = e.target.closest('[data-bg]');
      if (bg) { Look.clearMedia().then(function () { Look.set({ bg: bg.dataset.bg, media: false }); renderAppearance(); }); return; }
      var sb = e.target.closest('[data-seg] button');
      if (sb) { var o = {}; o[sb.parentNode.dataset.seg] = sb.dataset.v; Look.set(o); renderAppearance(); return; }
      var c = e.target.closest('[data-c]');
      if (c) { Look.set({ accent: c.dataset.c }); renderAppearance(); return; }
      if (e.target.closest('#upl-x')) { Look.clearMedia().then(renderAppearance); return; }
      if (e.target.closest('#look-reset')) { Look.reset(); renderAppearance(); }
    });
    root.addEventListener('input', function (e) {
      var t = e.target;
      if (t.dataset.k) { var o = {}; o[t.dataset.k] = Number(t.value); Look.set(o); t.nextSibling.textContent = t.value + t.dataset.u; }
      if (t.id === 'acc') { Look.set({ accent: t.value }); $('#acc-v').textContent = t.value; }
    });
    $('#upl').addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return;
      if (!/^(image|video)\//.test(f.type)) return toast('Nur Bild, GIF oder Video.', 'error');
      if (f.size > 60 * 1024 * 1024) return toast('Datei ist groesser als 60 MB.', 'error');
      Look.setMedia(f).then(function () { toast('Hintergrund gesetzt.', 'success'); renderAppearance(); }, function () { toast('Speichern nicht moeglich.', 'error'); });
    });
  }

  // ---------- Events ----------
  var view = $('#view');
  view.addEventListener('input', onInput);
  view.addEventListener('change', onInput);
  view.addEventListener('click', function (e) {
    var wType = e.target.closest('[data-wizard-type]');
    if (wType) {
      state.wizard = { step: 2, type: wType.dataset.wizardType, variant: null, preview: null };
      if (state.wizard.type === 'shop') { state.wizard.step = 3; loadPreview(); } else renderSetup();
      return;
    }
    var wVar = e.target.closest('[data-wizard-variant]');
    if (wVar) {
      state.wizard.variant = wVar.dataset.wizardVariant;
      state.wizard.step = 3;
      loadPreview();
      return;
    }
    var action = e.target.closest('[data-action]');
    if (!action) return;
    var a = action.dataset.action;
    if (a === 'send-panel') sendPanel(action);
    if (a === 'bv-setup') {
      if (state.dirty.botvoice) { toast('Bitte speichere zuerst deine Aenderungen.', 'error'); return; }
      action.disabled = true;
      api(guildPath('/botvoice/setup'), { method: 'POST' })
        .then(function () { toast('Kanal "NICHT STOEREN!" ist bereit, der Bot ist drin.', 'success'); loadGuild(); })
        .catch(function (err) { toast(err.message, 'error'); action.disabled = false; });
    }
    if (a === 'rules-send') simpleAction(action, 'rules', '/rules/send', 'Regeln wurden gesendet.');
    if (a === 'ac-send') simpleAction(action, 'activitycheck', '/activitycheck/send', 'Aktivitaets-Check wurde gesendet.');
    if (a === 'count-reset') simpleAction(action, 'counting', '/counting/reset', 'Zaehler steht wieder auf 0. Weiter geht es mit 1.');
    if (a === 'tv-hub') {
      if (state.dirty.tempvoice) { toast('Bitte speichere zuerst deine Aenderungen.', 'error'); return; }
      action.disabled = true;
      api(guildPath('/tempvoice/hub'), { method: 'POST' })
        .then(function (res) {
          toast(res.created ? 'Kanal "Create a Voice" wurde erstellt.' : 'Der Beitritts-Kanal existiert schon.', 'success');
          loadGuild();
        })
        .catch(function (err) { toast(err.message, 'error'); action.disabled = false; });
    }
    if (a === 'test-welcome') simpleAction(action, 'welcome', '/welcome/test', 'Testnachricht wurde gesendet.');
    if (a === 'send-verify') simpleAction(action, 'verify', '/verify/panel', 'Verifizierungs-Panel wurde gesendet.');
    if (a === 'send-br') sendButtonRoles(action);
    if (a === 'rep-add' || a === 'rep-remove') repeaterChange(action, a);
    if (a === 'reset-levels') resetLevels(action);
    if (a === 'del-warn') deleteWarn(action);
    if (a === 'clear-warns') clearWarns(action);
    if (a === 'gw-start') startGiveaway(action);
    if (a === 'gw-end' || a === 'gw-reroll' || a === 'gw-delete') giveawayAction(action, a);
    if (a === 'em-send') sendEmbed(action);
    if (a === 'run-setup') runSetup(action);
    if (a === 'wizard-back') {
      var w = state.wizard;
      w.preview = null;
      w.step = w.step === 3 && w.type !== 'shop' ? 2 : 1;
      renderSetup();
    }
    if (a === 'create-channel') createChannel(action);
    if (a === 'create-role') createRole(action);
    if (a === 'counters-now') simpleAction(action, 'counters', '/counters/update', 'Statistik-Kanaele werden aktualisiert.');
    if (a === 'poll-send') sendPoll(action);
    if (a === 'bd-del') listDelete(action, '/birthdays/', 'Geburtstag entfernt.', renderBirthdays);
    if (a === 'rm-del') listDelete(action, '/reminders/', 'Erinnerung geloescht.', renderReminders);
    if (a === 'stats-days') { state.statsDays = Number(action.dataset.days); renderStats(); }
    if (a === 'sec-tab') { state.tabs[state.section] = Number(action.dataset.i); renderSection(); return; }
    if (a === 'stats-table') { var tb = $('#st-table'); if (tb) tb.classList.toggle('hidden'); }
  });
  $('#save-btn').addEventListener('click', save);
  $('#discard-btn').addEventListener('click', discard);
  $('#menu-btn').addEventListener('click', function () { $('#sidebar').classList.toggle('open'); });
  document.addEventListener('click', function (e) {
    if (e.target.closest('#logout-btn')) logout();
  });
  window.addEventListener('hashchange', updateSavebar);

  // ---------- Start ----------
  Promise.all([api('/api/me'), api('/api/guilds'), api('/api/bot')])
    .then(function (res) {
      state.user = res[0];
      state.guilds = res[1];
      state.botConfig = res[2].config;
      route();
    })
    .catch(function (err) {
      $('#view').innerHTML = '<div class="glass empty-state"><h2 style="color:var(--text);margin-bottom:8px">Bot-API nicht erreichbar</h2><p>' + esc(err.message) + '</p><p class="hint" style="margin-top:8px">Laeuft der Bot auf deinem PC und stimmt API_URL in js/config.js?</p></div>';
    });
})();
