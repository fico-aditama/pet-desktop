// A crack in the glass, drawn anew every time.
const rand = (a, b) => a + Math.random() * (b - a);
export const crack = (size) => {
  const c = document.createElement('canvas'), k = devicePixelRatio, x = c.getContext('2d'), m = size / 2;
  c.width = c.height = size * k;
  c.className = 'crack';
  c.style.width = c.style.height = size + 'px';
  x.scale(k, k);
  x.lineCap = 'round';
  // One splinter line: a dark edge next to a bright one, thinner towards its end.
  const line = (points, w) => {
    for (const [color, off, extra] of [['rgba(15,20,25,.6)', 1.2, 0.8], ['rgba(255,255,255,.95)', 0, 0]])
      for (let i = 1; i < points.length; i++) {
        x.beginPath();
        x.moveTo(points[i - 1][0] + off, points[i - 1][1] + off);
        x.lineTo(points[i][0] + off, points[i][1] + off);
        x.strokeStyle = color;
        x.lineWidth = Math.max(0.5, w * (1 - i / (points.length + 1))) + extra;
        x.stroke();
      }
  };
  const run = (from, angle, far, w, branches) => {
    const points = [from], n = 3 + Math.floor(far / 60);
    for (let i = 0, [px, py] = from; i < n; i++) {
      angle += rand(-0.14, 0.14);
      px += (Math.cos(angle) * far) / n;
      py += (Math.sin(angle) * far) / n;
      points.push([px, py]);
      if (branches && i > 0 && Math.random() < 0.5) run([px, py], angle + rand(0.45, 0.95) * (Math.random() < 0.5 ? -1 : 1), far * rand(0.18, 0.42), w * 0.6, false);
    }
    line(points, w);
    return points;
  };
  const rays = 11 + Math.floor(Math.random() * 5);
  // Shattered middle: small bright and dark splinters.
  for (let i = 0; i < 26; i++) {
    const a = rand(0, 6.28), r = rand(0, size * 0.075), s = rand(3, size * 0.045);
    x.beginPath();
    for (let j = 0; j < 3; j++) x[j ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r + rand(-s, s), m + Math.sin(a) * r + rand(-s, s));
    x.closePath();
    x.fillStyle = Math.random() < 0.6 ? `rgba(255,255,255,${rand(0.35, 0.85)})` : `rgba(20,28,36,${rand(0.25, 0.55)})`;
    x.fill();
  }
  const main = Array.from({ length: rays }, (_, i) => run([m, m], ((i + rand(0, 0.8)) / rays) * 6.28, m * (Math.random() < 0.4 ? rand(0.75, 0.93) : rand(0.35, 0.6)), 2.6, true));
  // Splinters that broke across: straight pieces between neighbouring rays, not all the way round.
  main.forEach((ray, i) => {
    const next = main[(i + 1) % rays];
    for (const at of [1, 2]) if (Math.random() < 0.55) line([ray[at], next[at + (Math.random() < 0.3 ? 1 : 0)] || next[at]], 1.4);
  });
  return c;
};
