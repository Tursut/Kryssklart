import assert from 'node:assert/strict';

export async function checkSocial(page, heading) {
  const block = page.locator('.social');
  assert.equal(await block.locator('h2').innerText(), heading);
  const links = block.locator('a');
  assert.deepEqual(await links.evaluateAll(items => items.map(a => [a.innerText, a.href])), [
    ['Facebook', 'https://www.facebook.com/people/Kryssklartse/61598282734329/'],
    ['Instagram', 'https://www.instagram.com/kryssklart.se/']
  ]);
  for (const link of await links.all()) assert.ok(await link.isVisible());
}
