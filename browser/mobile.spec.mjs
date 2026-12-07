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

test('mobile header portrait preserves full prose width and optional centered composition',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 const sizes=await page.evaluate(()=>{document.body.dataset.avatars='on';document.body.dataset.reading='reader';document.body.dataset.mobilePortrait='header';document.documentElement.style.setProperty('--avatar-size','96px');
 const m=document.createElement('article');m.className='message has-portrait assistant';m.style.cssText='position:fixed;top:100px;left:0;right:0;z-index:100';m.innerHTML='<div class="tarot-rail"><div class="tarot-stick"><button class="tarot-card"></button><div class="cartographer-meta">#1</div></div></div><div class="heading">Story title</div><div class="scene-header manuscript-header">Scene location</div><div class="body">Full width prose</div>';document.body.append(m);
 const width=()=>({message:m.clientWidth,body:m.querySelector('.body').clientWidth,rail:m.querySelector('.tarot-rail').getBoundingClientRect().toJSON(),article:m.getBoundingClientRect().toJSON()});
 const header=width();document.body.dataset.mobilePortrait='center';const center=width();document.body.dataset.mobilePortrait='side';const side=width();m.remove();return {header,center,side}});
 expect(sizes.header.body).toBeGreaterThan(sizes.side.body+65);expect(sizes.center.body).toBeGreaterThan(sizes.side.body+65);expect(Math.abs(sizes.center.rail.left+sizes.center.rail.width/2-sizes.center.article.left-sizes.center.article.width/2)).toBeLessThan(2);
});

test('mobile portrait has equal left and right gutters in side and header layouts',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 const gaps=await page.evaluate(()=>{
  document.body.dataset.avatars='on';document.body.dataset.reading='reader';
  document.documentElement.style.setProperty('--avatar-size','96px');
  const m=document.createElement('article');m.className='message has-portrait assistant';m.style.cssText='position:fixed;top:100px;left:0;right:0';
  m.innerHTML='<div class="tarot-rail"><div class="tarot-stick"><button class="tarot-card"></button></div></div><div class="heading">Story title</div><div class="scene-header manuscript-header">Scene location</div><div class="body">Full width prose</div>';document.body.append(m);
  const measure=()=>{const a=m.getBoundingClientRect(),c=m.querySelector('.tarot-card').getBoundingClientRect(),h=m.querySelector('.heading').getBoundingClientRect();return [c.left-a.left-parseFloat(getComputedStyle(m).borderLeftWidth),h.left-c.right,a.right-h.right-parseFloat(getComputedStyle(m).borderRightWidth),c.width]};
  const out=[];for(const pad of [8,16,30]){document.documentElement.style.setProperty('--pad',pad+'px');for(const mode of ['side','header']){document.body.dataset.mobilePortrait=mode;out.push(measure())}}m.remove();return out;
 });
 for(const [left,right,end,portraitWidth] of gaps){expect(Math.abs(left-right)).toBeLessThan(1.1);expect(left).toBeCloseTo(6,0);expect(end).toBeLessThanOrEqual(8.1);expect(portraitWidth).toBeCloseTo(96,0)}
});
