// The settings window.
const ANIMALS = await (await fetch('animals.json')).json(),
  STRINGS = await (await fetch('strings.json')).json(),
  TABS = ['pets', 'reminders', 'stickers', 'settings'],
  main = document.querySelector('main'),
  nav = document.querySelector('nav');
let data = await desk.info(), tab = 'pets', message = '';
const text = (k, v = {}) => STRINGS[k][data.settings.lang === 'id' ? 1 : 0].replace(/\{(\w)\}/g, (_, n) => v[n]);
/** el('button.big', { onclick }, 'text', child…) */
const el = (what, props = {}, ...children) => {
  const [tag, ...classes] = what.split('.'), e = document.createElement(tag);
  e.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...children.filter((c) => c != null && c !== false));
  return e;
};
const nameOf = (id) => {
  const a = ANIMALS[id] || data.settings.mine.find((m) => m.id === id);
  return a && ((data.settings.lang === 'id' && a.nameId) || a.name);
};
const picked = async (what) => ((message = (await desk.add(what)) || ''), draw());

const card = (id, face, own) => {
  const n = data.settings.pets[id] || 0, total = Object.values(data.settings.pets).reduce((a, b) => a + b, 0), to = (k) => desk.change({ pets: { ...data.settings.pets, [id]: k } });
  return el('div.pet' + (n ? '.on' : ''), {}, el('div.face', {}, face), el('div.name', { title: nameOf(id) }, nameOf(id)),
    el('div.count', {}, el('button', { type: 'button', disabled: !n, onclick: () => to(n - 1), ariaLabel: `${nameOf(id)} −` }, '−'), el('b', {}, String(n)),
      el('button', { type: 'button', disabled: total >= data.most, onclick: () => to(n + 1), ariaLabel: `${nameOf(id)} +` }, '+'),
      own && el('button.bin', { type: 'button', onclick: () => desk.remove('mine', id) }, text('remove'))));
};
const pixels = (id) => el('div.pixels', { style: `background-image:url(sprites/${id}.png);background-position:-18px 0` });

const VIEW = {
  pets() {
    const total = Object.values(data.settings.pets).reduce((a, b) => a + b, 0), out = [el('p', {}, total >= data.most ? text('full', { n: data.most }) : text('total', { n: total }))];
    for (const kind of ['cat', 'dog', 'sheep', 'dino'])
      out.push(el('h2', {}, text(kind)), el('div.pets', {}, ...Object.entries(ANIMALS).filter(([, a]) => a.kind === kind).map(([id]) => card(id, kind === 'dino' ? el('img', { src: `thumbs/${id}.png`, alt: '' }) : pixels(id)))));
    out.splice(1, 0, el('h2', {}, text('mine')), el('p', {}, text('mineHelp')), el('div.pets', {}, ...data.settings.mine.map((m) => card(m.id, el('img', { src: `pictures/${m.file}`, alt: '' }), true))),
      el('div.line', { style: 'margin-top:8px' }, el('button', { type: 'button', onclick: () => picked('pet') }, text('addPhoto')), message && el('span', {}, message)));
    return out;
  },
  reminders() {
    const { settings } = data,
      what = el('input', { id: 'what', type: 'text', maxLength: 140, placeholder: text('whatHint'), ariaLabel: text('what') }),
      when = el('select', {}, ...['in', 'every', 'once', 'daily', 'weekday'].map((k) => el('option', { value: k }, text(k)))),
      minutes = el('input', { type: 'number', min: 1, max: 10080, value: 30, ariaLabel: text('minutes') }), unit = el('span', {}, text('minutes')),
      time = el('input', { type: 'time', value: '09:00', hidden: true }),
      who = el('select', {}, el('option', { value: '' }, text('anyone')), ...Object.keys(settings.pets).map((id) => el('option', { value: id }, nameOf(id))));
    when.onchange = () => {
      const timed = !['in', 'every'].includes(when.value);
      minutes.hidden = unit.hidden = timed;
      time.hidden = !timed;
    };
    const form = el('form', {}, el('h2', {}, text('what')), el('div.line', {}, what), el('div.line', {}, when, minutes, unit, time), el('label.line', {}, text('who'), who),
      el('div.line', {}, el('button', { type: 'submit' }, text('add')), el('button', { type: 'button', onclick: () => desk.tryReminder({ text: what.value.trim() || text('whatHint'), who: who.value }) }, text('try'))));
    form.onsubmit = async (e) => {
      e.preventDefault();
      const ok = await desk.addReminder({ text: what.value, when: when.value, minutes: minutes.value, time: time.value, who: who.value }),
        field = document.getElementById('what'); // drawn anew meanwhile
      if (ok) field.value = '';
      field.focus();
    };
    const rhythm = (r) => (r.repeat === 'every' ? `${text('every')} ${r.minutes} ${text('minutes')}, ` : r.repeat === 'once' ? '' : `${text(r.repeat)} ${r.time}, `) + text('next', { t: data.next[r.id] });
    return [form, settings.reminders.length ? el('ul', {}, ...settings.reminders.map((r) => el('li', {}, el('div.grow', {}, r.text, el('small', {}, rhythm(r))),
      el('button', { type: 'button', onclick: () => desk.tryReminder(r) }, text('try')), el('button', { type: 'button', onclick: () => desk.remove('reminders', r.id) }, text('remove'))))) : el('p', {}, text('noReminders'))];
  },
  stickers() {
    const all = data.settings.stickers;
    return [el('p', {}, text('stickerHelp')), el('div.line', {}, el('button', { type: 'button', onclick: () => picked('sticker') }, text('addSticker')), message && el('span', {}, message)),
      all.length ? el('ul', {}, ...all.map((s) => el('li', {}, el('img.mini', { src: `pictures/${s.file}`, alt: '' }), el('span.grow'), el('button', { type: 'button', onclick: () => desk.remove('stickers', s.id) }, text('remove'))))) : el('p.note', {}, text('noStickers'))];
  },
  settings() {
    const { settings: s } = data,
      choose = (key, options) => el('label', {}, el('span', {}, text({ size: 'size', follow: 'follow', lang: 'language' }[key])), el('select', { onchange: (e) => desk.change({ [key]: options[e.target.selectedIndex][1] }) }, ...options.map(([n, v]) => el('option', { selected: s[key] === v }, n)))),
      check = (key, on = s[key]) => el('label', {}, el('input', { type: 'checkbox', checked: on, onchange: (e) => desk.change({ [key]: e.target.checked }) }), text(key));
    return [el('div.set', {},
      choose('size', [[text('small'), 0.7], [text('medium'), 1], [text('large'), 1.4], [text('giant'), 2]]),
      choose('follow', [[text('followOff'), 'off'], [text('followOne'), 'one'], [text('followAll'), 'all']]),
      choose('lang', [['English', 'en'], ['Indonesia', 'id']]),
      check('sound'), data.linux && check('climb'), data.linux && check('dance'), check('sleep'), check('autostart', data.autostart),
      el('div.line', {}, el('button', { type: 'button', onclick: () => desk.quiet(!data.quiet) }, data.quiet ? text('quietUntil', { t: data.quiet }) : text('quietShort')), el('button', { type: 'button', onclick: () => desk.credits() }, text('credits')))),
      data.wayland && el('p.note', {}, text('wayland'))];
  },
};
const draw = () => {
  const { scrollTop } = main, draft = document.getElementById('what')?.value;
  document.documentElement.lang = data.settings.lang;
  nav.replaceChildren(...TABS.map((k) => el('button', { type: 'button', role: 'tab', ariaSelected: String(k === tab), onclick: () => ((tab = k), (message = ''), draw(), (main.scrollTop = 0)) }, text(k))));
  main.replaceChildren(...VIEW[tab]().filter(Boolean));
  main.scrollTop = scrollTop;
  return draft;
};
desk.on('settings', (v) => {
  data = v;
  const draft = draw();
  if (draft && tab === 'reminders') document.getElementById('what').value = draft;
});
draw();
