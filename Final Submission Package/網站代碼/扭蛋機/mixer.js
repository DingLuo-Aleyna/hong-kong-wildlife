// Coordinates are in the illustrated glass bowl's 512-unit-wide artboard.
window.createCapsuleMixer = function createCapsuleMixer(balls) {
  const dt = 1 / 120;
  const duration = 1550;
  const total = Math.round(duration / (1000 * dt));
  const smooth = t => {
    const v = Math.min(1, Math.max(0, t));
    return v * v * (3 - 2 * v);
  };
  const bodies = balls.map(({x, y, r}) => ({
    x, y, angle: 0, r: r * .73, // Smaller collision discs model overlap at different depths.
    vx: (Math.random() - .5) * 470 - (y - 325) * 2,
    vy: -150 - Math.random() * 280 + (x - 256) * 1.4,
    spin: (Math.random() - .5) * 650,
    phase: Math.random() * 2 * Math.PI
  }));

  function collide(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const overlap = a.r + b.r - d;
    if (overlap <= 0) return;
    const nx = d ? dx / d : 1, ny = d ? dy / d : 0;
    const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    const kick = .86 * Math.max(0, approach);
    const roll = ((a.vx - b.vx) * ny - (a.vy - b.vy) * nx) * Math.min(.12, kick * .001);
    a.x -= nx * overlap * .5;
    a.y -= ny * overlap * .5;
    b.x += nx * overlap * .5;
    b.y += ny * overlap * .5;
    a.vx -= nx * kick;
    a.vy -= ny * kick;
    b.vx += nx * kick;
    b.vy += ny * kick;
    a.spin += roll;
    b.spin += roll;
  }

  function contain(b) {
    const rx = 193 - b.r, ry = 166 - b.r;
    const dx = (b.x - 256) / rx, dy = (b.y - 325) / ry;
    const d = Math.hypot(dx, dy);
    if (d > 1) {
      b.x = 256 + dx * rx / d;
      b.y = 325 + dy * ry / d;
      const nx = dx / rx, ny = dy / ry;
      const bounce = 1.67 * Math.max(0, b.vx * nx + b.vy * ny) / (nx * nx + ny * ny);
      b.vx -= bounce * nx;
      b.vy -= bounce * ny;
    }
    if (b.y + b.r > 449) {
      b.y = 449 - b.r;
      const impact = Math.max(0, b.vy);
      b.spin += Math.min(.22, impact * .001) * (b.vx - b.spin);
      b.vy = -impact * .63;
    }
  }

  // Bake fixed steps once. Seeking and dropped render frames never change the draw.
  const rest = balls.map(({x, y}) => ({x, y, angle: 0}));
  const frames = [rest];
  for (let step = 1; step < total; step++) {
    const t = step * dt;
    const settle = smooth((t - .72) / .46);
    const force = 1 - settle;
    const drive = 42 * Math.cos(10 * t) * force;
    const stiffness = 18 + 146 * settle;
    const drag = 3 + 18 * settle;
    bodies.forEach((b, i) => {
      const kick = Math.sin(23 * t + b.phase) * 1350 * force;
      const ax = (balls[i].x - b.x) * stiffness - b.vx * drag - (b.y - 325) * drive + kick;
      const ay = (balls[i].y - b.y) * stiffness - b.vy * drag + (b.x - 256) * drive + 1260 * force - kick;
      b.vx += ax * dt;
      b.vy += ay * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += (b.vx * 3 + kick - b.spin * (5 + 14 * settle) - b.angle * (30 + 98 * settle)) * dt;
      b.angle += b.spin * dt;
    });
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) collide(bodies[i], bodies[j]);
      contain(bodies[i]);
    }
    // Ease between the projected resting stack and the moving collision discs.
    const mix = smooth(t / .125) * (1 - smooth((t - 1.1) / .45));
    frames.push(bodies.map((b, i) => ({
      x: balls[i].x + (b.x - balls[i].x) * mix,
      y: balls[i].y + (b.y - balls[i].y) * mix,
      angle: 80 * Math.tanh(b.angle / 80) * mix
    })));
  }
  frames.push(rest);

  return function sample(elapsedMs) {
    const index = Math.max(0, Math.min(1, elapsedMs / duration)) * total;
    const lo = Math.floor(index);
    const a = frames[lo], b = frames[Math.min(total, lo + 1)];
    const f = index - lo;
    return a.map((p, i) => ({
      x: p.x + (b[i].x - p.x) * f,
      y: p.y + (b[i].y - p.y) * f,
      angle: p.angle + (b[i].angle - p.angle) * f
    }));
  };
};
