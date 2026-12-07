import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
async function library(page){await page.locator('.mobile-menu:visible, #desktop-nav button:has-text("Библиотека"):visible').first().click()}
test('working story create, append, edit, swipe, undo, branch and draft',async({page})=>{
 const name='Story '+randomUUID();await page.goto('/');await library(page);await page.getByRole('button',{name:'＋ Новая история',exact:true}).click();
 await page.locator('#narrative-name').fill(name);await page.locator('#narrative-text').fill('Opening');await page.locator('#narrative-confirm').click();
 await expect(page.locator('.message[data-id="0"] .body')).toHaveText('Opening');
 await page.getByLabel('Черновик сообщения').fill('Second');await page.getByRole('button',{name:'Добавить сообщение',exact:true}).click();
 await expect(page.locator('.message[data-id="1"] .body')).toHaveText('Second');
 const first=page.locator('.message[data-id="0"]');await page.locator('#orbit-toggle').click();await page.locator('#first').click();await first.getByRole('button',{name:'Править текст',exact:true}).click();
 await page.locator('#narrative-text').fill('Edited');await page.locator('#narrative-confirm').click();await expect(first.locator('.body')).toHaveText('Edited');
 await first.getByRole('button',{name:'Действия сообщения'}).click();await expect(first.locator('.post-actions .post-menu')).toBeVisible();await first.getByRole('button',{name:'＋ Вариант',exact:true}).click();await page.locator('#narrative-text').fill('Alternate');await page.locator('#narrative-confirm').click();await expect(first.locator('.body')).toHaveText('Alternate');
 await first.getByRole('button',{name:'Предыдущий вариант'}).click();await expect(first.locator('.body')).toHaveText('Edited');
 await page.locator('#orbit-toggle').click();await page.locator('#narrative-undo').click();await expect(first.locator('.body')).toHaveText('Alternate');
 await page.locator('#orbit-toggle').click();await page.locator('#narrative-redo').click();await expect(first.locator('.body')).toHaveText('Edited');
 await page.getByLabel('Черновик сообщения').fill('Draft survives');
 await first.getByRole('button',{name:'Действия сообщения'}).click();await first.getByRole('button',{name:'Ветка',exact:true}).click();await page.locator('#narrative-name').fill(name+' branch');await page.locator('#narrative-confirm').click();
 await expect(page.locator('#story-title')).toHaveText(name+' branch');await expect(first.locator('.body')).toHaveText('Edited');
 await page.locator('#cancel').click();await library(page);
 await page.locator('.working-list article').filter({has:page.getByRole('heading',{name,exact:true})}).getByRole('button',{name:'Открыть рабочую историю'}).click();
 await expect(page.getByLabel('Черновик сообщения')).toHaveValue('Draft survives');await expect(page.locator('#story-title')).toHaveText(name);
});

 test('composer drafts survive close, reload and browser storage loss independently per chat',async({page})=>{
 const names=['Draft A '+randomUUID(),'Draft B '+randomUUID()];await page.goto('/');
 const field=page.getByLabel('Черновик сообщения');
 async function create(name){await library(page);await page.getByRole('button',{name:'＋ Новая история',exact:true}).click();await page.locator('#narrative-name').fill(name);await page.locator('#narrative-text').fill('Opening');await page.locator('#narrative-confirm').click();await expect(page.locator('#story-title')).toHaveText(name)}
 async function open(name){await library(page);await page.locator('.working-list article').filter({has:page.getByRole('heading',{name,exact:true})}).getByRole('button',{name:'Открыть рабочую историю'}).click();await expect(page.locator('#story-title')).toHaveText(name)}
 await create(names[0]);await field.fill('First draft\n  ✧');await page.locator('#cancel').click();
 await create(names[1]);await expect(field).toHaveValue('');const persisted=page.waitForResponse(r=>r.url().endsWith('/draft')&&r.request().method()==='POST'&&r.ok());await field.fill('Second draft');await persisted;
 await page.reload();await open(names[0]);await expect(field).toHaveValue('First draft\n  ✧');await page.locator('#cancel').click();
 await page.evaluate(()=>{for(const key of Object.keys(localStorage))if(key.startsWith('starlight-draft:'))localStorage.removeItem(key)});
 await page.reload();await open(names[1]);await expect(field).toHaveValue('Second draft');await page.getByRole('button',{name:'Добавить сообщение',exact:true}).click();await expect(field).toHaveValue('');await page.locator('#cancel').click();await open(names[0]);await expect(field).toHaveValue('First draft\n  ✧');
 });
