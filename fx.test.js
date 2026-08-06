/* Tests for the effects layer. Run: node --test */
const test = require('node:test');
const assert = require('node:assert');
const FX = require('./fx.js');

const newFx = () => new FX.Fx();

test('emitting creates active particles', () => {
  const fx = newFx();
  assert.strictEqual(fx.activeCount(), 0);
  fx.emit(50, 50, '#fff', 10, 1);
  assert.strictEqual(fx.activeCount(), 10);
});

test('particles expire once their lifetime runs out', () => {
  const fx = newFx();
  fx.emit(50, 50, '#fff', 10, 1);
  fx.update(2000);
  assert.strictEqual(fx.activeCount(), 0);
});

test('the pool is fixed — over-emitting recycles instead of growing', () => {
  const fx = newFx();
  const before = fx.particles.length;
  fx.emit(10, 10, '#fff', FX.MAX_PARTICLES * 3, 1);
  assert.strictEqual(fx.particles.length, before, 'pool grew');
  assert.ok(fx.activeCount() <= FX.MAX_PARTICLES);
});

test('gravity pulls particles downward over time', () => {
  const fx = newFx();
  fx.emit(50, 50, '#fff', 40, 1);
  fx.update(16);
  const first = fx.particles.slice(0, 40).map(p => p.y);
  for (let i = 0; i < 40; i++) fx.update(16);
  const after = fx.particles.slice(0, 40).map(p => p.y);
  const fell = after.filter((y, i) => y > first[i]).length;
  assert.ok(fell > 30, `only ${fell}/40 particles fell`);
});

test('burstRow emits only for filled cells', () => {
  const fx = newFx();
  const colors = [null, '#f00', null, '#0f0', null, null, null, null, null, null];
  fx.burstRow(120, 300, colors, 30);
  assert.ok(fx.activeCount() > 0);
  assert.strictEqual(fx.activeCount(), 2 * 8, 'expected 8 particles per filled cell');
});

test('shake is capped and decays to a standstill', () => {
  const fx = newFx();
  fx.addShake(1000);
  assert.ok(fx.shake <= FX.SHAKE_CAP, `shake ${fx.shake} exceeded cap`);

  for (let i = 0; i < 200; i++) fx.update(16);
  assert.strictEqual(fx.shake, 0);
  assert.strictEqual(fx.shakeX, 0);
  assert.strictEqual(fx.shakeY, 0);
});

test('shake offsets stay within the current magnitude', () => {
  const fx = newFx();
  fx.addShake(6);
  for (let i = 0; i < 20; i++) {
    fx.update(16);
    assert.ok(Math.abs(fx.shakeX) <= FX.SHAKE_CAP + 0.001);
    assert.ok(Math.abs(fx.shakeY) <= FX.SHAKE_CAP + 0.001);
  }
});

test('clear() wipes particles and shake', () => {
  const fx = newFx();
  fx.emit(10, 10, '#fff', 50, 1);
  fx.addShake(5);
  fx.clear();
  assert.strictEqual(fx.activeCount(), 0);
  assert.strictEqual(fx.shake, 0);
});

test('approach converges on the target without overshooting', () => {
  let v = 0;
  for (let i = 0; i < 200; i++) v = FX.approach(v, 10, 0.45, 16.67);
  assert.strictEqual(v, 10);

  v = 0;
  const once = FX.approach(v, 10, 0.45, 16.67);
  assert.ok(once > 0 && once < 10, `overshot: ${once}`);
});

test('approach is frame-rate independent', () => {
  // One 32ms step should land near two 16ms steps.
  let coarse = FX.approach(0, 100, 0.4, 32);
  let fine = FX.approach(FX.approach(0, 100, 0.4, 16), 100, 0.4, 16);
  assert.ok(Math.abs(coarse - fine) < 1.5,
    `coarse ${coarse.toFixed(2)} vs fine ${fine.toFixed(2)}`);
});

test('approach handles a zero delta and an already-met target', () => {
  assert.strictEqual(FX.approach(5, 5, 0.5, 16), 5);
  assert.strictEqual(FX.approach(3, 9, 0.5, 0), 3);
});

test('draw does not throw and leaves alpha reset', () => {
  const fx = newFx();
  fx.emit(10, 10, '#fff', 20, 1);
  fx.update(16);
  const calls = [];
  const ctx = {
    globalAlpha: 1,
    fillStyle: '',
    fillRect: (...a) => calls.push(a)
  };
  fx.draw(ctx);
  assert.ok(calls.length > 0, 'nothing was drawn');
  assert.strictEqual(ctx.globalAlpha, 1, 'alpha left dirty');
});
