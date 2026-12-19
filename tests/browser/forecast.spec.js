import {test,expect} from '@playwright/test';
import {createCollection,saveVehicle,saveSession} from '../../docs/history.js';

test('a partial low spot warns immediately and correcting history clears it @live',async({page})=>{
  await page.goto('./');
  await page.getByRole('button',{name:'Measure tread'}).click();
  await page.getByLabel('A F Outer').fill('1.5');
  await expect(page.locator('#tread-warning')).toContainText('Below the 1.6 mm');
  await page.getByLabel('A F Outer').fill('3.2');
  await expect(page.locator('#tread-warning')).toContainText('3.2 mm summer');
  await page.getByRole('button',{name:'Save entry'}).click();
  await expect(page.locator('.tread-link .danger')).toContainText('3.2 mm summer');
  await page.locator('.log').first().click();
  await page.getByLabel('A F Outer').fill('6.2');
  await expect(page.locator('#tread-warning')).toBeEmpty();
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page.locator('.tread-link')).toContainText('6.20 mm');
  await expect(page.locator('.tread-link .danger')).toHaveCount(0);
});

test('tread outlook explains the limiting edge and switches seasonal thresholds @live',async({page})=>{
  const car = saveVehicle(createCollection(),{name:'Example',odometerUnit:'km'});
  const sample = (date,odometer,value,setName) => ({date,odometer,kind:'tires',operation:'measure',setName,
    before:'ABCD',after:'ABCD',readings:Array.from({length:4},()=>Array(8).fill(value))});
  const winter = sample('2024-01',8000,null,'Winter');
  winter.readings[2][0]=4.5;
  const next = sample('2024-09',19000,6,'Summer');
  next.readings[1][3]=5;
  const {collection} = saveSession(car.collection,{vehicleId:car.vehicleId,date:'2024-01',odometerUnit:'km'},
    [winter,sample('2024-03',9000,7,'Summer'),next]);
  await page.goto('./');
  await page.getByRole('button',{name:'Transfer'}).click();
  await page.locator('[type=file]').setInputFiles({name:'sample.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(collection))});
  await page.getByText('Merge data').click();
  await expect(page.locator('dialog')).toBeHidden();
  await expect(page.locator('.tread-link')).toContainText('5,600 mi');
  await page.locator('.tread-link').click();
  const panel = page.locator('.forecast');
  await expect(panel.locator('.estimate')).toContainText('9,000 km');
  await expect(panel).toContainText('Tire B’s outer edge');
  await expect(panel).toContainText('3.2 mm');
  await panel.locator('summary').click();
  await expect(panel.locator('table')).toContainText('7.00 → 5.00');
  await page.setViewportSize({width:320,height:700});
  expect(await page.evaluate(()=>document.body.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator('#set').selectOption('Winter');
  await expect(panel.locator('.danger')).toContainText('4.8 mm');
  await expect(panel).toContainText('4.0 mm');
  await expect(panel).toContainText('1.6 mm');
  await expect(panel).toContainText('No set estimate');
  await expect(panel.locator('.estimate')).toHaveCount(0);
});
