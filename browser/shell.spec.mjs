import {test,expect} from '@playwright/test';
test('shell navigation, live appearance and saved settings',async({page})=>{
 await page.goto('/');await expect(page.locator('.demo')).toBeVisible();await page.getByRole('button',{name:'Оформление',exact:true}).click();
 await expect(page.locator('#panel')).toBeVisible();await expect(page.locator('#panel-title')).toHaveText('Appearance Studio');
 await page.getByLabel('Размер текста',{exact:true}).fill('20');await expect.poll(()=>page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--prose-size').trim())).toBe('20px');
 await page.getByRole('button',{name:'Закрыть меню'}).click();await page.reload();await expect.poll(()=>page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--prose-size').trim())).toBe('20px');
 await page.locator('.header-actions [data-panel="settings"]').click();await expect(page.locator('#panel-title')).toHaveText('Silver Control Atlas');await expect(page.locator('#panel-content')).toContainText('Celestial Gallery');
});
test('demo stays separate from reader and returns after close',async({page})=>{
 await page.goto('/');const raw=Buffer.from(JSON.stringify({mes:'Actual story'}));await page.locator('#file').setInputFiles({name:'one.jsonl',mimeType:'text/plain',buffer:raw});await expect(page.locator('.message .body')).toHaveText('Actual story');await expect(page.locator('.demo')).toHaveCount(0);await page.locator('#orbit-toggle').click();await page.locator('#cancel').click();await expect(page.locator('.demo')).toBeVisible();
});
for(const width of [320,360,390,430])test('narrow shell '+width,async({page})=>{await page.setViewportSize({width,height:720});await page.goto('/');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();await expect(page.locator('.mobile-nav')).toHaveCount(0);await page.locator('.header-actions [data-panel="settings"]').click();await expect(page.locator('#panel-title')).toHaveText('Silver Control Atlas');await page.getByRole('button',{name:'Закрыть меню'}).click();await page.getByRole('button',{name:'Оформление',exact:true}).click();await expect(page.locator('#panel')).toBeVisible();expect(await page.locator('#panel').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBeTruthy()});

test('Velvet has bounded motion and respects reduced motion',async({page})=>{
 await page.goto('/');await expect(page.locator('.demo')).toBeVisible();
 const b=page.getByRole('button',{name:'Оформление',exact:true});const duration=await b.evaluate(e=>getComputedStyle(e).transitionDuration);expect(duration).not.toBe('0s');
 await b.click();await expect(page.locator('#panel')).toBeVisible();
 await page.getByRole('button',{name:'Закрыть меню'}).click();await expect(page.locator('#panel')).toBeHidden();
 await page.emulateMedia({reducedMotion:'reduce'});expect(await b.evaluate(e=>getComputedStyle(e).transitionDuration)).toBe('0s');
 await b.click();await expect(page.locator('#panel')).toBeVisible();await page.getByRole('button',{name:'Закрыть меню'}).click();await expect(page.locator('#panel')).toBeHidden();
});
