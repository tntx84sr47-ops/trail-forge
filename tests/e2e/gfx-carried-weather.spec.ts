import { test, expect, type Page } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-61 «everything you carry is in the same weather», 956x440 on the iPhone path (iPhone UA, ?gpu=1). The hero holds an
 * axe with a pick, a sickle, a lasso and a bow on the hotbar (GFX-23: pick across the back, sickle at the hip, lasso coil;
 * GFX-24: a quiver with the bow). Dry → soaked (the GFX-48 outfit model set directly: soaking takes ~40 s) → snowed on and
 * frosted: the hung tools, the quiver and the GFX-9 load on the back change with the outfit, in place. ?gearweather=0: they stay plain.
 * SwiftShader: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Look = Record<string, { key: string; color: number }>;

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const cx = st.camp.x + 3, cz = st.camp.z + 3;
    const p = st.player.position;
    p.x = cx - 1; p.z = cz + 1; p.y = tf.heightAt(p.x, p.z) + 0.1;
    if (st.companion) { st.companion.x = cx - 12; st.companion.z = cz + 12; }
    const j = st.companions?.jacqueline; if (j) { j.x = cx - 13; j.z = cz + 11; }
    for (const id of ['axe', 'pick', 'sickle', 'lasso', 'bow']) if (!st.inventory.some((r: { id: string }) => r.id === id)) st.inventory.push({ id, qty: 1 });
    st.hotbar = ['axe', 'pick', 'sickle', 'lasso', 'bow', null];
    st.hotbarIndex = 0;
  });
  await o.page.waitForTimeout(1500);
  return o;
}

const looks = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __tf: TF; __tfStowKit?: { looks: Record<string, Look> }; __tfQuiver3d?: { members: Record<string, { weather?: string } | null> } };
  const id = w.__tf.state.activeId;
  return { stow: w.__tfStowKit?.looks[id] ?? {}, quiver: w.__tfQuiver3d?.members[id]?.weather ?? null };
});
/** Sets the hero's outfit weather (and the sky) so the next frames re-tint what is carried. */
const weather = (page: Page, sky: string, v: Record<string, number>) => page.evaluate(([sky, v]) => {
  const w = window as unknown as { __tf: TF; __tfGearWear: { weather: Record<string, number> } };
  w.__tf.state.weather = sky;
  Object.assign(w.__tfGearWear.weather, v);
}, [sky, v] as const);
/** Behind the hero, a little to the right: the back tool, the quiver and the hip tool in one frame. */
const behind = (page: Page) => page.evaluate(() => {
  const tf = (window as unknown as { __tf: TF }).__tf;
  const st = tf.state, p = st.player.position, yaw = st.player.yaw ?? 0;
  const a = yaw + Math.PI + 0.45;
  const y = tf.heightAt(p.x, p.z);
  tf.camAt([p.x + Math.sin(a) * 1.7, y + 1.45, p.z + Math.cos(a) * 1.7], [p.x, y + 1.0, p.z]);
});

test('GFX-61: the tools hung on the body and the quiver soak, take snow and frost with the outfit; ?gearweather=0 plain', async () => {
  test.setTimeout(300_000);
  const { browser, page, errors } = await setup('?gpu=1');
  await page.waitForFunction(() => {
    const w = window as unknown as { __tf: TF; __tfStowKit?: { looks: Record<string, Look> }; __tfQuiver3d?: { members: Record<string, unknown> } };
    const id = w.__tf.state.activeId;
    return !!w.__tfStowKit?.looks[id]?.back && !!w.__tfQuiver3d?.members[id];
  }, null, { timeout: 30_000 });
  await cleanUi(page);
  await page.addStyleTag({ content: '#hud{display:none!important}' });

  await weather(page, 'clear', { wet: 0, low: 0, mud: 0, snow: 0, bootSnow: 0, rime: 0, ground: 0 });
  await page.waitForFunction(() => {
    const w = window as unknown as { __tf: TF; __tfStowKit: { looks: Record<string, Look> } };
    return /\|00$/.test(w.__tfStowKit.looks[w.__tf.state.activeId]?.back?.key ?? '');
  }, null, { timeout: 30_000 });
  const dry = await looks(page);
  expect(dry.quiver).toBe('00');
  await behind(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/shots/gfx61-carried-dry-956x440.png' });

  await weather(page, 'rain', { wet: 1, low: 1 });
  await page.waitForFunction(() => {
    const w = window as unknown as { __tf: TF; __tfStowKit: { looks: Record<string, Look> }; __tfQuiver3d: { members: Record<string, { weather?: string }> } };
    const id = w.__tf.state.activeId;
    return /\|40$/.test(w.__tfStowKit.looks[id]?.back?.key ?? '') && w.__tfQuiver3d.members[id]?.weather === '40';
  }, null, { timeout: 30_000 });
  const wet = await looks(page);
  for (const place of ['back', 'hip', 'coil']) {
    expect(wet.stow[place]!.key.endsWith('|40')).toBe(true);
  }
  expect(wet.stow.back!.color).not.toBe(dry.stow.back!.color);
  expect(await page.evaluate(() => (window as unknown as { __tfCarry?: { weatherKey: string } }).__tfCarry?.weatherKey)).toBe('40'); // the load on the back soaks too
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/gfx61-carried-soaked-956x440.png' });

  await weather(page, 'clear', { wet: 0.2, low: 0.2, snow: 1, rime: 1 });
  await page.waitForFunction(() => {
    const w = window as unknown as { __tf: TF; __tfStowKit: { looks: Record<string, Look> }; __tfQuiver3d: { members: Record<string, { weather?: string }> } };
    const id = w.__tf.state.activeId;
    return /s\dr\d$/.test(w.__tfStowKit.looks[id]?.back?.key ?? '') && /s\dr\d/.test(w.__tfQuiver3d.members[id]?.weather ?? '');
  }, null, { timeout: 30_000 });
  const snowed = await looks(page);
  expect(snowed.stow.hip!.key).toMatch(/r\d$/); // frost on the sickle at the hip
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/gfx61-carried-snowed-956x440.png' });
  // GFX-62: snow on the upward faces of the load on the back (vertex colours), seen from above and behind
  await page.waitForFunction(() => ((window as unknown as { __tfCarry?: { snowed: number } }).__tfCarry?.snowed ?? 0) > 0, null, { timeout: 30_000 });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state, p = st.player.position, yaw = st.player.yaw ?? 0;
    const a = yaw + Math.PI + 0.3;
    const y = tf.heightAt(p.x, p.z);
    tf.camAt([p.x + Math.sin(a) * 1.3, y + 2.5, p.z + Math.cos(a) * 1.3], [p.x, y + 1.2, p.z]);
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/shots/gfx62-load-snow-956x440.png' });
  await weather(page, 'clear', { snow: 0 });
  await page.waitForFunction(() => (window as unknown as { __tfCarry?: { snowed: number } }).__tfCarry?.snowed === 0, null, { timeout: 30_000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/gfx62-load-no-snow-956x440.png' });
  console.log('GFX61', JSON.stringify({ dry, wet, snowed }));
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&gearweather=0');
  await off.page.waitForFunction(() => {
    const w = window as unknown as { __tf: TF; __tfStowKit?: { looks: Record<string, Look> } };
    return !!w.__tfStowKit?.looks[w.__tf.state.activeId]?.back;
  }, null, { timeout: 30_000 });
  await off.page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.weather = 'rain'; });
  await off.page.waitForTimeout(1500);
  const plain = await looks(off.page);
  expect(plain.stow.back!.key.endsWith('|')).toBe(true);
  expect(plain.quiver).toBe('');
  await off.browser.close();
});
