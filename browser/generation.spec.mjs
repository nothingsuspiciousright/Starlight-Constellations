import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
test('connection profiles and streamed UI, keys not persisted',async({page})=>{
 const title='Generation '+randomUUID();await page.goto('/');await page.locator('.mobile-menu').click();await page.getByRole('button',{name:'＋ Новая история',exact:true}).click();
 await page.locator('#narrative-name').fill(title);await page.locator('#narrative-text').fill('Opening');await page.locator('#narrative-confirm').click();await expect(page.locator('.message .body')).toHaveText('Opening');
 // No remote API access: emulate the local generation transport.
 await page.evaluate(()=>{localStorage.setItem('starlight-connections-v1',JSON.stringify({profiles:[{id:'fixture',name:'Mock',endpoint:'https://example.invalid/v1',model:'mock',stream:true,keyless:true}],selected:'fixture',stories:{}}))});
 await page.reload();await page.locator('.mobile-menu').click();
 await page.locator('.working-list article').filter({has:page.getByRole('heading',{name:title,exact:true})}).getByRole('button',{name:'Открыть рабочую историю'}).click();
 await expect(page.getByRole('button',{name:'Отправить модели',exact:true})).toBeVisible();
 await page.route('**/api/generate',async route=>{
  const body=route.request().postDataJSON();expect(body.connection.model).toBe('mock');expect(body.draft).toBe('Hello');
  await route.fulfill({contentType:'application/x-ndjson',body:JSON.stringify({type:'request',model:'mock'})+'\n'+JSON.stringify({type:'delta',text:'Partial output'})+'\n'+JSON.stringify({type:'error',message:'Mock interruption'})+'\n'});
 });
 await page.getByLabel('Черновик сообщения').fill('Hello');await page.getByRole('button',{name:'Отправить модели',exact:true}).click();
 await expect(page.locator('#generation-state')).toContainText('Mock interruption');await expect(page.locator('#generation-text')).toHaveText('Partial output');await expect(page.getByLabel('Черновик сообщения')).toHaveValue('Hello');
 expect(await page.evaluate(()=>localStorage.getItem('starlight-connections-v1'))).not.toContain('"key":');
});
