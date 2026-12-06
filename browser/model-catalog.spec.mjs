import {test,expect} from '@playwright/test';
test('sync, search and pinned route persist with chosen model',async({page})=>{
 await page.goto('/');await page.locator('#orbit-toggle').click();await page.locator('#orbit-menu').getByRole('button',{name:'Модели'}).click();
 const models=[{id:'same',name:'A model',route:'moonshot',label:'Moonshot',protocol:'openai',base:'https://proxy.example/proxy/moonshot/v1',key:'moonshot/same'},{id:'same',name:'Z model',route:'google-ai',label:'Google AI',protocol:'gemini',base:'https://proxy.example/proxy/google-ai/v1beta',key:'google/same'}];
 await page.route('**/api/models/sync',route=>route.fulfill({json:{models,updatedAt:new Date().toISOString(),errors:[]}}));
 await page.getByLabel('API Base URL').fill('https://proxy.example');await page.getByLabel('API ключ').fill('fixture');await page.getByRole('button',{name:'Sync'}).click();
 await expect(page.locator('.model-row')).toHaveCount(2);await page.getByRole('button',{name:'Закрепить Z model · Google AI'}).click();await expect(page.locator('.model-row').first()).toContainText('Z model');
 await page.getByLabel('Поиск моделей').fill('moonshot');await expect(page.locator('.model-row')).toHaveCount(1);await page.getByLabel('Поиск моделей').fill('');
 await page.getByRole('button',{name:'Выбрать Z model · Google AI'}).click();await expect(page.getByLabel('ID модели')).toHaveValue('same');await page.getByRole('button',{name:'Сохранить подключение'}).click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('starlight-connections-v1')));expect(saved.profiles[0].selection.protocol).toBe('gemini');expect(JSON.stringify(saved)).not.toContain('fixture');
 await expect(page.locator('.model-row').first()).toContainText('Z model');
});
