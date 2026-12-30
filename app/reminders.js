// When a reminder is due. repeat: 'once' (at `next`), 'every' (N minutes), 'daily' or 'weekday' (at `time`, "HH:MM").
const MINUTE = 60e3,
  REPEAT = ['once', 'every', 'daily', 'weekday'];

/** The first moment after `now` at which the clock shows `time`. */
const clock = (time, now, weekday) => {
  const [h, m] = time.split(':').map(Number),
    d = new Date(now);
  d.setHours(h, m, 0, 0);
  while (d.getTime() <= now || (weekday && [0, 6].includes(d.getDay()))) d.setDate(d.getDate() + 1), d.setHours(h, m, 0, 0);
  return d.getTime();
};

/** A clean reminder from what the form sent, or null. */
const create = (v, now, id) => {
  const text = String(v.text || '').trim().slice(0, 140),
    minutes = Math.round(Number(v.minutes)),
    timed = v.when !== 'in' && v.when !== 'every';
  if (!text || !['in', ...REPEAT].includes(v.when)) return null;
  if (timed ? !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time) : !(minutes >= 1 && minutes <= 10080)) return null;
  const r = { id, text, who: String(v.who || ''), repeat: v.when === 'in' ? 'once' : v.when };
  if (r.repeat === 'every') r.minutes = minutes;
  if (r.repeat === 'daily' || r.repeat === 'weekday') r.time = v.time;
  r.next = timed ? clock(v.time, now, v.when === 'weekday') : now + minutes * MINUTE;
  return r;
};

/** The reminder after somebody pressed Done; null when it is finished. */
const after = (r, now) =>
  r.repeat === 'once' ? null : { ...r, next: r.repeat === 'every' ? now + r.minutes * MINUTE : clock(r.time, now, r.repeat === 'weekday') };

/** At start: an "every N minutes" that ran out while the program was closed begins again; the others are shown late rather than never. */
const wake = (list, now) => list.map((r) => (r.repeat === 'every' && r.next <= now ? after(r, now) : r));

module.exports = { MINUTE, clock, create, after, wake };
