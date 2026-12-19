import {test,expect,chromium,webkit} from '@playwright/test';

const button = (page,name) => page.getByRole('button',{name,exact:true});
const saved = page => expect(page.locator('.draft-status')).toHaveText('Draft saved on this device');

test('a new swap resumes offline after closing the page with no previously saved vehicle @live',async ({page,context})=>{
  await page.goto('./');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await button(page,'Tire swap').click();
  await page.getByLabel('Date',{exact:true}).fill('2025-11-04');
  await page.getByLabel('Odometer (km)').fill('40000');
  await page.getByLabel('Notes').fill('Retorque');
  await page.getByLabel('A V Inner').fill('6.59');
  await page.locator('#positions summary').click();
  await button(page,'Diagonal').click();
  await button(page,'C').click();
  await page.getByLabel('C O Outer').fill('5.34');
  await saved(page);
  await page.close();
  await context.setOffline(true);
  const next = await context.newPage();
  await next.goto('./');
  await expect(next.getByLabel('C O Outer')).toBeFocused();
  await expect(next.getByLabel('C O Outer')).toHaveValue('5.34');
  await expect(next.getByLabel('Date',{exact:true})).toHaveValue('2025-11-04');
  await expect(next.getByLabel('Odometer (km)')).toHaveValue('40000');
  await expect(next.getByLabel('Notes')).toHaveValue('Retorque');
  await expect(next.locator('#positions')).toHaveAttribute('open','');
  await expect(next.locator('#positions summary')).toContainText('DC / BA');
  await button(next,'A').click();
  await expect(next.getByLabel('A V Inner')).toHaveValue('6.59');
  await button(next,'Save entry').click();
  await expect(next.locator('dialog')).toBeHidden();
  await next.reload();
  await expect(next.locator('.log')).toHaveCount(1);
  await expect(next.locator('dialog')).toBeHidden();
  await expect(next.locator('.draft-bar')).toHaveCount(0);
});

test('paused edits are separate from history and can be discarded or committed @live',async ({page})=>{
  await page.goto('./');
  await button(page,'Measure tread').click();
  await page.getByLabel('A V Inner').fill('6.24');
  await button(page,'Save entry').click();
  await page.locator('.log').click();
  await page.getByLabel('A V Inner').fill('7.25');
  await button(page,'B').click();
  await button(page,'Close').click();
  await page.reload();
  await button(page,'Resume draft').click();
  await expect(button(page,'B')).toHaveAttribute('aria-pressed','true');
  await button(page,'A').click();
  await expect(page.getByLabel('A V Inner')).toHaveValue('7.25');
  page.once('dialog',d=>d.accept());
  await button(page,'Discard draft').click();
  await page.locator('.log').click();
  await expect(page.getByLabel('A V Inner')).toHaveValue('6.24');
  await page.getByLabel('A V Inner').fill('7.33');
  await page.reload();
  await expect(page.getByLabel('A V Inner')).toHaveValue('7.33');
  await button(page,'Save changes').click();
  await expect(page.locator('dialog')).toBeHidden();
  await page.reload();
  await expect(page.locator('.log')).toHaveCount(1);
  await expect(page.locator('.draft-bar')).toHaveCount(0);
  await page.locator('.log').click();
  await expect(page.getByLabel('A V Inner')).toHaveValue('7.33');
});

test('resume after a full browser restart, with custom set and winter remount @live',async ({baseURL,browserName},info)=>{
  const launch = () => ({chromium,webkit})[browserName].launchPersistentContext(info.outputPath('draft-profile'),{headless:true,baseURL});
  let profile = await launch();
  try {
    let page = await profile.newPage();
    await page.goto('./');
    await button(page,'Rotate tires').click();
    await page.locator('dialog [name=set]').selectOption('');
    await page.getByLabel('Set name').fill('Winter 2026');
    await page.locator('[name=after0]').selectOption('B');
    await page.locator('[name=remount]').check();
    await page.locator('#gauge summary').click();
    await button(page,'D').click();
    await page.getByLabel('D R Inner').fill('0');
    await profile.close();
    profile = await launch();
    page = await profile.newPage();
    await page.goto('./');
    await expect(page.getByLabel('Set name')).toHaveValue('Winter 2026');
    await expect(page.locator('[name=remount]')).toBeChecked();
    await expect(page.getByLabel('D R Inner')).toHaveValue('0');
    await button(page,'Save entry').click();
    await expect(page.locator('.wheel b')).toHaveText(['B','A','C','D']);
  } finally {await profile.close();}
});

test('an unfinished new entry stays with its car through other saves and vehicle switches',async({page})=>{
  await page.goto('./');
  await button(page,'Measure tread').click();
  await page.getByLabel('A F Outer').fill('4.5');
  await page.keyboard.press('Escape');
  await button(page,'My car').click();
  await button(page,'Add vehicle').click();
  await page.getByLabel('Vehicle name').fill('Truck');
  await button(page,'Save vehicle').click();
  await expect(page.locator('.hero h1')).toContainText('Truck');
  await expect(page.locator('.draft-bar')).toHaveCount(0);
  await button(page,'Truck').click();
  await page.getByLabel('Current vehicle').selectOption({label:'My car'});
  await button(page,'Resume draft').click();
  await expect(page.getByLabel('A F Outer')).toHaveValue('4.5');
  await expect(page.locator('.log')).toHaveCount(0);
});

test('unavailable storage warns and leaves the entry editable',async({page})=>{
  await page.addInitScript(()=>{
    Storage.prototype.setItem = () => { throw new DOMException('Full','QuotaExceededError'); };
  });
  await page.goto('./');
  await button(page,'Measure tread').click();
  await page.getByLabel('A F Outer').fill('4.5');
  await expect(page.locator('.draft-status')).toContainText('Draft not saved');
  await button(page,'Save entry').click();
  await expect(page.locator('.log')).toHaveCount(1);
});
test('unfinished decimals and their original units survive a settings change @live',async ({page})=>{
  await page.goto('./');
  await button(page,'Measure tread').click();
  await page.getByLabel('Odometer (km)').fill('20800');
  await page.getByLabel('A F Inner').fill('6.');
  await button(page,'Close').click();
  await button(page,'My car').click();
  await page.getByLabel('Distance').selectOption('mi');
  await button(page,'Save vehicle').click();
  await button(page,'Resume draft').click();
  await expect(page.getByLabel('Odometer (km)')).toHaveValue('20800');
  await expect(page.getByLabel('A F Inner')).toHaveValue('6.');
  await page.keyboard.type('45');
  await expect(page.getByLabel('A F Inner')).toHaveValue('6.45');
  await page.getByLabel('A F Inner').fill('6,28');
  await button(page,'Save entry').click();
  await expect(page.locator('.log')).toContainText('20,800 km');
  await page.locator('.log').click();
  await expect(page.getByLabel('A F Inner')).toHaveValue('6.28');
});

test('a failed transaction leaves the new draft available on reload',async ({page})=>{
  await page.goto('./');
  await button(page,'Measure tread').click();
  await page.getByLabel('A V Inner').fill('6.22');
  await page.evaluate(()=>{
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(...args) {
      const result = put.apply(this,args);
      this.transaction.abort();
      return result;
    };
  });
  await button(page,'Save entry').click();
  await expect(page.locator('dialog [role=alert]')).not.toBeEmpty();
  await page.reload();
  await expect(page.getByLabel('A V Inner')).toHaveValue('6.22');
  await button(page,'Save entry').click();
  await expect(page.locator('.log')).toHaveCount(1);
});
