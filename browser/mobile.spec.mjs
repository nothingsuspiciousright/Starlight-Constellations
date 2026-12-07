import {test,expect} from '@playwright/test';
test('mobile preview embeds actual app at selected CSS width and rotates',async({page})=>{
 await page.goto('/mobile');const frame=page.frameLocator('#app');await expect(frame.locator('.demo')).toBeVisible();
 await expect.poll(()=>page.locator('#app').evaluate(e=>e.contentWindow.innerWidth)).toBe(390);
 await page.locator('#device').selectOption('320,640');await expect.poll(()=>page.locator('#app').evaluate(e=>e.contentWindow.innerWidth)).toBe(320);
 await expect(frame.locator('.mobile-nav')).toHaveCount(0);await frame.getByRole('button',{name:'Меню',exact:true}).click();await expect(frame.locator('#panel-title')).toHaveText('Silver Control Atlas');await frame.getByRole('button',{name:'Закрыть меню'}).click();await page.locator('#rotate').click();await expect.poll(()=>page.locator('#app').evaluate(e=>e.contentWindow.innerWidth)).toBe(640);
 await page.locator('#keyboard').click();await expect.poll(()=>page.locator('#app').evaluate(e=>e.contentWindow.innerHeight)).toBeLessThan(320);
 await page.locator('#rotate').click();await page.locator('#keyboard').click();
 await frame.getByRole('button',{name:'Оформление',exact:true}).click();await expect(frame.locator('#panel-title')).toHaveText('Appearance Studio');
});
