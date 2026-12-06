import {test,expect} from '@playwright/test';
import {randomUUID,createHash} from 'node:crypto';
test('persistent catalog, duplicate, original export and reader',async({page,request})=>{
 const unique='Library '+randomUUID(),name=unique+'.jsonl',body=Buffer.from(JSON.stringify({character_name:'Test',chat_metadata:{}})+'\n'+JSON.stringify({mes:'Original '+unique,swipes:['Original '+unique,'Alternative'],unknown:true})+'\n');
 await page.goto('/');await page.locator('.mobile-menu:visible, #desktop-nav button:has-text("Библиотека"):visible').first().click();
 await page.getByLabel('Импорт историй в библиотеку').setInputFiles({name,mimeType:'application/json',buffer:body});
 await expect(page.locator('.library-import-report')).toContainText('сохранено');
 await page.getByLabel('Поиск в библиотеке').fill(unique);
 await expect(page.locator('.library-story')).toHaveCount(1);await expect(page.locator('.library-story')).toContainText(name);
 await page.getByLabel('Импорт историй в библиотеку').setInputFiles({name,mimeType:'application/json',buffer:body});await expect(page.locator('.library-import-report')).toContainText('уже в библиотеке');
 const id=createHash('sha256').update(body).digest('hex');
 const downloaded=await request.get('/api/library/'+id+'/original');expect(downloaded.ok()).toBeTruthy();expect(await downloaded.body()).toEqual(body);
 await page.reload();await page.locator('.mobile-menu:visible, #desktop-nav button:has-text("Библиотека"):visible').first().click();
 await page.getByLabel('Поиск в библиотеке').fill(unique);await expect(page.locator('.library-story')).toHaveCount(1);
 await page.locator('.library-story').getByRole('button',{name:'Читать',exact:true}).click();
 await expect(page.locator('.message .body')).toHaveText('Original '+unique);
 const denied=await request.post('/api/library/import',{data:body,headers:{'content-type':'application/octet-stream'}});expect(denied.status()).toBe(403);
});
