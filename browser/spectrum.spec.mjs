import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
test('import preset, save story settings and preview actual payload',async({page})=>{
 await page.goto('/');await page.locator('.mobile-menu').click();await page.getByRole('button',{name:'＋ Новая история',exact:true}).click();
 await page.locator('#narrative-name').fill('Spectrum '+randomUUID());await page.locator('#narrative-text').fill('Opening');await page.locator('#narrative-confirm').click();await expect(page.locator('.message .body')).toHaveText('Opening');
 await page.locator('#orbit-toggle').click();await page.locator('#orbit-menu').getByRole('button',{name:'Промпт'}).click();
 const preset={prompts:[{identifier:'main',name:'Main',role:'system',content:'Hello {{user}}',enabled:true},{identifier:'chatHistory',name:'History',role:'system',marker:true,enabled:true}],prompt_order:[{character_id:100001,order:[{identifier:'main',enabled:true},{identifier:'chatHistory',enabled:true}]}]};
 await page.getByLabel('Импорт пресета SillyTavern').setInputFiles({name:'Spectrum-'+randomUUID()+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(preset))});
 await expect(page.locator('.spectrum-block')).toHaveCount(2);await page.getByLabel('Контекст',{exact:true}).fill('48000');await page.getByRole('button',{name:'Сохранить настройки истории'}).click();await expect(page.locator('.spectrum-view .library-status')).toContainText('сохранены');
 await page.getByRole('button',{name:'Собрать запрос'}).click();await expect(page.locator('.spectrum-result')).toContainText('Снимок собран');await page.locator('.spectrum-result summary').filter({hasText:'JSON запроса'}).click();await expect(page.locator('.spectrum-result textarea')).toHaveValue(/Hello You/);await expect(page.locator('.spectrum-result textarea')).toHaveValue(/Opening/);
});
