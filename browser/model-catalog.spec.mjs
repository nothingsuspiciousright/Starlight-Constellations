import {test,expect} from '@playwright/test';
test('sync, search and pinned route persist with chosen model',async({page})=>{
 await page.goto('/');await page.locator('#orbit-toggle').click();await page.locator('#orbit-menu').getByRole('button',{name:'Модели'}).click();
 const models=[{id:'same',name:'A model',route:'moonshot',label:'Moonshot',protocol:'openai',base:'https://proxy.example/proxy/moonshot/v1',key:'moonshot/same'},{id:'same',name:'Z model',route:'google-ai',label:'Google AI',protocol:'gemini',base:'https://proxy.example/proxy/google-ai/v1beta',key:'google/same'}];
 await page.route('**/api/models/sync',route=>route.fulfill({json:{models,updatedAt:new Date().toISOString(),errors:[]}}));
 await page.getByLabel('API Base URL').fill('https://proxy.example');await page.getByLabel('API ключ').fill('fixture');await page.getByRole('button',{name:'Sync'}).click();
 await expect(page.locator('.model-row')).toHaveCount(2);await page.getByRole('button',{name:'Закрепить Z model · Google AI'}).click();await expect(page.locator('.model-row').first()).toContainText('Z model');
 await page.getByLabel('Поиск моделей').fill('moonshot');await expect(page.locator('.model-row')).toHaveCount(1);await page.getByLabel('Поиск моделей').fill('');
 await page.getByRole('button',{name:'Выбрать Z model · Google AI'}).click();await expect(page.getByLabel('ID модели')).toHaveValue('same');await expect(page.locator('.model-picker + .connection-save-actions')).toHaveCount(1);await expect(page.locator('.connection-save-actions + .connection-save-status + .library-field input[aria-label="ID модели"]')).toHaveCount(1);await page.getByRole('button',{name:'Сохранить подключение'}).click();
 await expect(page.locator('.connection-save-status')).toContainText('сохранён');const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('starlight-connections-v1')));expect(saved.profiles[0].selection.protocol).toBe('gemini');expect(JSON.stringify(saved)).not.toContain('fixture');
 await expect(page.locator('.model-row').first()).toContainText('Z model');
});

test('connection survives panel reopen, refresh, scope change and route selection',async({page})=>{
 const open=async()=>{await page.locator('#orbit-toggle').click();await page.locator('#orbit-menu').getByRole('button',{name:'Модели'}).click()};
 const close=()=>page.getByRole('button',{name:'Закрыть меню',exact:true}).click();
 await page.goto('/');await open();
 const models=[{id:'carbon-test',name:'Carbon Test',route:'google-ai',label:'Google AI',protocol:'openai',base:'https://proxy.example/proxy/google-ai/v1',key:'carbon-route'}];
 await page.route('**/api/models/sync',route=>route.fulfill({json:{models,updatedAt:new Date().toISOString(),errors:[]}}));
 await page.getByLabel('API Base URL').fill('https://proxy.example');await page.getByLabel('API ключ').fill('secret-test-only');await page.getByRole('button',{name:'Sync'}).click();
 await page.getByRole('button',{name:'Выбрать Carbon Test · Google AI'}).click();
 await page.getByLabel('Temperature',{exact:true}).fill('0.85');await page.getByLabel('Top P',{exact:true}).fill('0.95');
 await page.getByRole('button',{name:'Сохранить подключение',exact:true}).click();
 await expect(page.locator('.connection-save-status')).toContainText('сохранён и активен');
 await expect(page.locator('.connection-save-status')).toContainText('сохранён');const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('starlight-connections-v1')));expect(saved.selected).toBe(saved.profiles[0].id);expect(saved.profiles[0].temperature).toBe(0.85);expect(saved.profiles[0].top_p).toBe(0.95);expect(saved.profiles[0].selection.key).toBe('carbon-route');expect(JSON.stringify(saved)).not.toContain('secret-test-only');
 await close();await open();
 await expect(page.getByLabel('ID модели')).toHaveValue('carbon-test');await expect(page.getByLabel('Temperature',{exact:true})).toHaveValue('0.85');await expect(page.getByLabel('Top P',{exact:true})).toHaveValue('0.95');await expect(page.locator('.credential-status')).toContainText('Ключ сохранён');await expect(page.getByLabel('API ключ')).toHaveValue('');
 // Scope changes must not destroy the currently edited model or unsaved sampler values.
 await page.getByLabel('Temperature',{exact:true}).fill('0');await page.getByLabel('Общий профиль',{exact:true}).selectOption('');
 await expect(page.getByLabel('Temperature',{exact:true})).toHaveValue('0');await expect(page.getByLabel('ID модели')).toHaveValue('carbon-test');
 await page.getByRole('button',{name:'Сохранить и использовать',exact:true}).click();await expect(page.locator('.connection-save-status')).toContainText('сохранён и активен');
 await page.reload();await open();await expect(page.getByLabel('ID модели')).toHaveValue('carbon-test');await expect(page.getByLabel('Temperature',{exact:true})).toHaveValue('0');await expect(page.getByLabel('Top P',{exact:true})).toHaveValue('0.95');await expect(page.getByLabel('API ключ')).toHaveValue('');
 await expect(page.locator('.model-selection')).toContainText('Carbon Test');await expect(page.locator('.credential-status')).toContainText('Ключ сохранён');
 await expect(page.getByRole('button',{name:'Очистить ключ',exact:true})).toHaveCount(0);
 const save=page.getByRole('button',{name:'Сохранить подключение',exact:true}),use=page.getByRole('button',{name:'Сохранить и использовать',exact:true}),remove=page.getByRole('button',{name:'Удалить профиль',exact:true});
 const a=await save.boundingBox(),b=await use.boundingBox();expect(Math.abs(a.width-b.width)).toBeLessThan(2);expect(Math.abs(a.height-b.height)).toBeLessThan(2);
 page.once('dialog',d=>d.dismiss());await remove.click();await expect(page.locator('.credential-status')).toContainText('Ключ сохранён');await expect(page.getByLabel('ID модели')).toHaveValue('carbon-test');

});


test('Stellar Pulse preserves semantic colors despite silver theme and displays actual HTTP codes',async({page})=>{
 await page.goto('/');await page.locator('#orbit-toggle').click();await page.locator('#orbit-menu').getByRole('button',{name:'Модели'}).click();
 const ids=['available','error','unavailable','unknown'],models=ids.map(id=>({id,name:id,route:'',label:'Direct',protocol:'openai',base:'https://pestcore.org/v1',key:id}));
 await page.route('**/api/models/sync',route=>route.fulfill({json:{models,updatedAt:new Date().toISOString(),errors:[]}}));
 await page.route('**/api/models/health',route=>route.fulfill({json:{provider:'pestcore',status:'ok',checked:new Date().toISOString(),rows:[{id:'available',healthy:true,lastStatus:200},{id:'error',healthy:true,lastStatus:503},{id:'unavailable',healthy:false,lastStatus:422}],local:[]}}));
 await page.getByLabel('API Base URL').fill('https://pestcore.org/v1');await page.getByLabel('API ключ').fill('fixture');await page.getByRole('button',{name:'Sync'}).click();
 const row=id=>page.locator('.model-row').filter({has:page.getByRole('button',{name:'Выбрать '+id+' · Direct',exact:true})});
 for(const [id,code,color] of [['available','HTTP 200','rgb(131, 188, 154)'],['error','HTTP 503','rgb(216, 180, 117)'],['unavailable','HTTP 422','rgb(212, 119, 119)'],['unknown','HTTP —','rgb(147, 147, 153)']]){
  await expect(row(id).locator('.model-health-code')).toHaveText(code);
  await expect.poll(()=>row(id).locator('.model-health-dot').evaluate(e=>getComputedStyle(e,'::before').backgroundColor)).toBe(color);
 }
});


test('compact model rows show distinct IDs only and expand health details inline',async({page})=>{
 await page.goto('/');await page.locator('#orbit-toggle').click();await page.locator('#orbit-menu').getByRole('button',{name:'Модели'}).click();
 const models=[{id:'neon',name:'neon',route:'',label:'Direct',protocol:'openai',base:'https://pestcore.org/v1',key:'neon'},{id:'carbon',name:'Carbon Display',route:'',label:'Direct',protocol:'openai',base:'https://pestcore.org/v1',key:'carbon'}];
 await page.route('**/api/models/sync',r=>r.fulfill({json:{models,updatedAt:new Date().toISOString(),errors:[]}}));
 await page.route('**/api/models/health',r=>r.fulfill({json:{provider:'pestcore',status:'ok',checked:new Date().toISOString(),rows:[{id:'neon',healthy:true,lastStatus:200}],local:[]}}));
 await page.getByLabel('API Base URL').fill('https://pestcore.org/v1');await page.getByLabel('API ключ').fill('fixture');await page.getByRole('button',{name:'Sync'}).click();
 const row=page.locator('.model-row').filter({has:page.getByRole('button',{name:'Выбрать neon · Direct',exact:true})});
 await expect(row.locator('.model-health-code')).toHaveText('HTTP 200');await expect(row.locator('.model-id')).toHaveCount(0);
 await expect(page.locator('.model-row .model-id')).toHaveText('carbon');
 const dot=row.getByRole('button',{name:'Статус neon'});await dot.click();await expect(row.locator('.model-health-detail')).toContainText('HTTP 200');await expect(dot).toHaveAttribute('aria-expanded','true');await dot.click();await expect(row.locator('.model-health-detail')).toBeHidden();
});

test('favorites use a small consistent silver SVG and keep a comfortable tap target',async({page})=>{
 await page.setViewportSize({width:320,height:700});await page.goto('/');await page.locator('#orbit-toggle').click();await page.locator('#orbit-menu').getByRole('button',{name:'Модели'}).click();
 const model={id:'test',name:'Favorite fixture',route:'',label:'Direct',protocol:'openai',base:'https://pestcore.org/v1',key:'fixture'};
 await page.route('**/api/models/sync',r=>r.fulfill({json:{models:[model],updatedAt:new Date().toISOString(),errors:[]}}));await page.route('**/api/models/health',r=>r.fulfill({json:{provider:'pestcore',status:'ok',checked:new Date().toISOString(),rows:[],local:[]}}));
 await page.getByLabel('API Base URL').fill('https://pestcore.org/v1');await page.getByLabel('API ключ').fill('fixture');await page.getByRole('button',{name:'Sync'}).click();
 const pin=page.locator('.model-row .model-pin');await expect(pin.locator('svg')).toHaveCSS('width','15px');await expect(pin.locator('svg')).toHaveCSS('fill','none');expect((await pin.boundingBox()).height).toBeGreaterThanOrEqual(44);
 await pin.click();await expect(pin).toHaveAttribute('aria-pressed','true');await expect(pin.locator('svg')).not.toHaveCSS('fill','none');
 await pin.click();await expect(pin).toHaveAttribute('aria-pressed','false');
});
