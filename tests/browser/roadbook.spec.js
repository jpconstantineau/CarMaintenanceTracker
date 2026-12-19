import {test,expect} from '@playwright/test';

const button = (page,name) => page.getByRole('button',{name,exact:true});
const nav = (page,name) => page.getByRole('navigation').getByRole('link',{name});
async function save(page, edit = false) {
  await button(page, edit ? 'Save changes' : 'Save entry').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('measure, rotate, correct and review all four tires @live',async ({page}) => {
  await page.goto('./');
  await button(page,'Measure tread').click();
  await page.getByLabel('Odometer (km)').fill('123456');
  for (const tire of 'ABCD') {
    await button(page,tire).click();
    for (const p of 'VFOR') {
      await page.getByLabel(tire+' '+p+' Inner').fill('6.41');
      await page.getByLabel(tire+' '+p+' Outer').fill('6.61');
    }
  }
  await expect(page.locator('.progress:visible')).toContainText('6.51 mm');
  await save(page);
  await expect(page.locator('.wheel')).toHaveCount(4);
  await expect(page.locator('.wheel').first()).toContainText('6.51 mm');
  await button(page,'Rotate tires').click();
  await button(page,'Save entry').click();
  await expect(page.locator('dialog [role=alert]')).toContainText('Move at least');
  await button(page,'Front ↔ rear').click();
  await save(page);
  await page.reload();
  await expect(page.locator('.wheel b')).toHaveText(['C','D','A','B']);
  await nav(page,'Tires').click();
  await expect(page.locator('.wear')).toContainText('6.41');
  await page.locator('.log').filter({hasText:'Tread measurement'}).click();
  await page.getByLabel('A V Inner').fill('0');
  await save(page,true);
  await expect(page.locator('.wear tbody tr').first()).toContainText('0.00');
  await page.locator('.log').filter({hasText:'Tire rotation'}).click();
  page.once('dialog',d => d.accept());
  await button(page,'Delete').click();
  await expect(page.locator('.wheel b')).toHaveText(['A','B','C','D']);
});

test('transfer a seasonal plan to a second device and deduplicate @live', async ({page,browser,baseURL}) => {
  await page.goto('./');
  await button(page,'Log entry').click();
  await page.locator('dialog [data-do="new:remove"]').click();
  await button(page,'Diagonal').click();
  await page.getByText('Tread depth · mm').click();
  await page.getByLabel('A V Inner').fill('6.1');
  await save(page);
  await expect(page.locator('.layout')).toContainText('Next install');
  await button(page,'Transfer').click();
  const download = page.waitForEvent('download');
  await button(page,'Export backup').click();
  const file = await (await download).path();
  const other = await browser.newPage({baseURL});
  try {
    await other.goto('./');
    for (let i=0;i<2;i++) {
      await button(other,'Transfer').click();
      await other.locator('input[type=file]').setInputFiles(file);
      await expect(other.locator('dialog')).toContainText((i ? '0' : '2')+' additions · 0 conflicts');
      await button(other,'Merge data').click();
      await expect(other.locator('dialog')).toBeHidden();
      await other.reload();
      await expect(other.locator('.wheel b')).toHaveText(['D','C','B','A']);
      await expect(other.locator('.log')).toHaveCount(1);
    }
    await other.locator('.quick [data-do="new:install"]').click();
    await expect(other.locator('[name=after0]')).toHaveValue('D');
    await save(other);
    await expect(other.locator('.layout')).toContainText('On car');
  } finally { await other.close(); }
});

test('oil, fuel, maintenance, filter, edit and reload @live',async ({page}) => {
  await page.goto('./');
  await page.locator('.quick [data-do="new:oil-change"]').click();
  await page.getByLabel('Odometer (km)').fill('900');
  await page.getByLabel('Oil / filter').fill('5W-30');
  await save(page);
  await page.locator('.quick [data-do="new:maintenance"]').click();
  await page.getByLabel('Service performed').fill('<b>Brakes</b>');
  await save(page);
  for (const [km,amount] of [[1000,20],[1500,40]]) {
    await page.locator('.quick [data-do="new:fueling"]').click();
    await page.getByLabel('Odometer (km)').fill(String(km));
    await page.getByLabel('Fuel (L)').fill(String(amount));
    await save(page);
  }
  await nav(page,'Insights').click();
  await expect(page.locator('main')).toContainText('8.00 L/100 km');
  await expect(page.locator('main')).toContainText('600 km');
  await nav(page,'History').click();
  await page.getByLabel('Filter history').selectOption('maintenance');
  await expect(page.locator('.log')).toHaveCount(1);
  await expect(page.locator('.log')).toContainText('<b>Brakes</b>');
  await page.locator('.log').click();
  await page.getByLabel('Service performed').fill('Brake pads');
  await save(page,true);
  await page.reload();
  await expect(page.locator('#rows')).toContainText('Brake pads');
});

test('keyboard entry, dark theme and narrow screens @live',async ({page}) => {
  await page.setViewportSize({width:320,height:740});
  await page.goto('./');
  await button(page,'Settings').click();
  await page.getByLabel('Appearance').selectOption('dark');
  await page.keyboard.press('Escape');
  await button(page,'My car').click();
  await page.getByLabel('Vehicle name').fill('Long'.repeat(22));
  await button(page,'Save vehicle').click();
  await expect(page.locator('dialog')).toBeHidden();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(page.locator('.hero h1')).toContainText('LongLong');
  for (const route of ['Overview','History','Insights','Tires']) {
    await nav(page,route).click();
    await expect(nav(page,route)).toHaveAttribute('aria-current','page');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
  await button(page,'Measure tread').click();
  await page.getByLabel('A V Inner').fill('6.4');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('A V Outer')).toBeFocused();
  expect(await page.locator('dialog').evaluate(d => d.scrollWidth <= d.clientWidth)).toBe(true);
  await save(page);
});

test('offline restart and edit @live',async ({page,context,browserName}) => {
  await page.goto('./');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await button(page,'Add odometer reading').click();
  await page.getByLabel('Odometer (km)').fill('44550');
  await save(page);
  await page.reload();
  await expect(page.locator('.mileage')).toContainText('44,550 km');
});
