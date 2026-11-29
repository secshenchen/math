// Capture the real offline app, including its own account and grading controls.
const {chromium} = require('playwright');
const {mkdirSync, writeFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');

(async () => {
  const out = resolve(process.env.UI_REVIEW_DIR || 'candidate/review/ui');
  mkdirSync(out, {recursive:true});
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({viewport:{width:1440,height:1000},offline:true});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(resolve('index.html')).href);
    await page.locator('#username').waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => document.fonts.check('27px Fraunces')),true);
    await page.screenshot({path:resolve(out,'desktop-login.png'),fullPage:true});
    await page.locator('#username').fill('几何练习');
    await page.locator('#password').fill('ui-review-123');
    await page.locator('#confirmPassword').fill('ui-review-123');
    await page.locator('#register').click();
    await page.locator('#workspace').waitFor();
    assert.equal(await page.locator('#coverDrawing svg').count(),0);
    await page.screenshot({path:resolve(out,'desktop-practice.png'),fullPage:true});
    await page.locator('#entry').fill('84cm²');
    await page.locator('#response button').click();
    assert.match(await page.locator('#feedback').textContent(),/正确/);
    await page.locator('#solution summary').click();
    await page.locator('#solutionSvg svg').waitFor();
    await page.screenshot({path:resolve(out,'desktop-answer.png'),fullPage:true});
    const challengeId = await page.evaluate(() => JSON.parse(document.getElementById('bank').textContent)
      .find(q => q.category === '综合几何模型' && q.difficulty === '挑战').id);
    await page.locator('#search').fill(String(challengeId));
    await page.locator('#solution summary').click();
    await page.locator('#solutionSvg svg').waitFor();
    await page.screenshot({path:resolve(out,'desktop-challenge.png'),fullPage:true});
    const issues = [];
    for (const width of [360,390,720,768,1024,1440]) {
      await page.setViewportSize({width,height:900});
      await page.waitForFunction(width => document.getElementById('practiceFilters').open === (width > 720),width);
      if (width > 720) assert.equal(await page.locator('#category').isVisible(),true);
      else assert.equal(await page.locator('#practiceFilters').getAttribute('open'),null);
      const state = await page.evaluate(() => ({
        width:innerWidth,scroll:document.documentElement.scrollWidth,
        small:[...document.querySelectorAll('button,summary,input:not([type=file]),select')]
          .filter(el => el.getClientRects().length && !el.closest('[hidden]'))
          .filter(el => el.getBoundingClientRect().height < 43.9)
          .map(el => ({id:el.id,text:el.textContent.slice(0,30),height:el.getBoundingClientRect().height}))
      }));
      if (state.scroll > width || state.small.length) issues.push(state);
    }
    assert.deepEqual(issues,[]);
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(() => !document.getElementById('practiceFilters').open);
    assert.equal(await page.locator('#practiceFilters').getAttribute('open'),null);
    await page.screenshot({path:resolve(out,'mobile-answer.png'),fullPage:true});
    await page.locator('#practiceFilters > summary').click();
    await page.locator('#search').fill('');
    await page.locator('#category').selectOption('蝴蝶模型');
    await page.locator('#learn').click();
    await page.locator('#practiceFilters > summary').click();
    await page.screenshot({path:resolve(out,'mobile-lesson.png'),fullPage:true});
    await page.locator('#accountTools summary').click();
    await page.locator('#logout').click();
    await page.screenshot({path:resolve(out,'mobile-login.png'),fullPage:true});
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await page.locator('#signIn').evaluate(el => getComputedStyle(el).transitionDuration),'0s');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
    await page.locator('#username').fill('W'.repeat(40));
    await page.locator('#password').fill('ui-long-name-123');
    await page.locator('#confirmPassword').fill('ui-long-name-123');
    await page.locator('#register').click();
    await page.locator('#workspace').waitFor();
    for (const width of [360,390,768,1440]) {
      await page.setViewportSize({width,height:900});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true,'40-character username must wrap');
    }
    assert.deepEqual(errors,[]);
    writeFileSync(resolve(out,'result.json'),JSON.stringify({offline:true,widths:[360,390,720,768,1024,1440],fontEmbedded:true,minimumTargetHeight:44,errors,issues},null,2));
    console.log(`UI review passed: ${out}`);
  } finally {await browser.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
