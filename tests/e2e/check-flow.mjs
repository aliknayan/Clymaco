import { chromium } from 'playwright';

const answersByQuestion = {
  company_name: 'Alpha Exports Private Limited',
  contact_email: 'buyer.test@example.com',
  contact_phone: '+91 90000 00000',
  buyer_letter: 'Please send your EPR number for Germany before we can release the order.',
};

const multiPicks = {
  markets: ['DE', 'GB'],
  goods: ['PACKAGED_GOODS'],
  materials: ['PAPER_BOARD', 'PLASTIC_FILM'],
  existing_registrations: ['NOWHERE'],
};

const shots = process.argv[2] ?? '.';

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://localhost:3000/check', { waitUntil: 'networkidle' });
await page.screenshot({ path: `${shots}/check-intro.png` });

await page.click('[data-action="start"]');

const seen = [];
for (let step = 0; step < 60; step += 1) {
  const submit = await page.$('[data-action="submit"]');
  if (submit) break;

  const holder = await page.waitForSelector('[data-question]', { timeout: 5000 });
  const questionId = await holder.getAttribute('data-question');
  const key = await holder.getAttribute('data-key');
  const type = await holder.getAttribute('data-type');
  seen.push(key);

  if (key === 'channel@DE' && shots) {
    await page.screenshot({ path: `${shots}/check-percountry.png` });
  }

  if (type === 'single_select') {
    const options = await holder.$$('[data-option]');
    await options[0].click();
    await page.waitForTimeout(200);
    continue;
  }

  if (type === 'multi_select' || type === 'country_multi_select') {
    const picks = multiPicks[questionId] ?? [];
    if (picks.length === 0) {
      const options = await holder.$$('[data-option]');
      await options[0].click();
    } else {
      for (const pick of picks) {
        const option = await holder.$(`[data-option="${pick}"]`);
        await option.click();
        await page.waitForTimeout(80);
      }
    }
    await page.click('[data-action="next"]');
    await page.waitForTimeout(150);
    continue;
  }

  const field = await holder.$('input, textarea');
  await field.fill(answersByQuestion[questionId] ?? 'test');
  await page.click('[data-action="next"]');
  await page.waitForTimeout(150);
}

await page.screenshot({ path: `${shots}/check-final.png` });
await page.click('[data-action="submit"]');
await page.waitForURL(/\/check\/[0-9a-f-]{36}/, { timeout: 15000 });
await page.waitForLoadState('networkidle');
await page.screenshot({ path: `${shots}/check-result.png`, fullPage: true });

console.log('screens answered:', seen.length);
console.log(JSON.stringify(seen, null, 0));
console.log('result url:', page.url());

const expected = ['channel@DE', 'channel@GB', 'volume_band@DE', 'volume_band@GB'];
const missing = expected.filter((key) => !seen.includes(key));
if (missing.length > 0) {
  console.error('per country screens missing:', missing);
  process.exitCode = 1;
}

await browser.close();
