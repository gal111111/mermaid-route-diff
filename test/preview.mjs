// Capture real DOM elements from the default sample in a social preview layout.
export async function preview(page, path, language) {
  const card=await page.context().browser().newPage({offline:true, locale:'en-US'});
  try {
    await card.setViewportSize({width:1200,height:630});
    await card.goto(page.url()+'#order-'+language);
    await card.waitForSelector('#map svg');
    await card.evaluate(()=>{
      const brand=document.querySelector('.brand');
      const verdict=document.querySelector('#verdict');
      const map=document.querySelector('#map').cloneNode(true);
      const heading=document.querySelector('h1');
      const legend=document.querySelector('.legend');
      const zh=document.documentElement.lang.startsWith('zh');
      heading.textContent=zh?'加急订单能绕过审核吗？':'Can an express order skip review?';
      const tag=document.createElement('div');
      tag.textContent=zh?'Mermaid 流程图对比':'Mermaid flowchart comparison';
      const header=document.createElement('div');
      header.append(brand,tag);
      const graph=document.createElement('div');
      graph.className='canvas';
      graph.append(map);
      const body=document.body;
      const original=document.createElement('div');
      original.hidden=true;
      original.append(...body.childNodes);
      body.append(header,heading,graph,legend,verdict,original);
      const style=document.createElement('style');
      style.textContent=`
        body{padding:27px 55px 30px;background:white;border-top:7px solid #6240df;height:630px}
        body>div:first-child{display:flex;align-items:center;justify-content:space-between;color:#565971;font-size:21px}
        .brand{font-size:26px;color:#25243c}
        h1{margin:11px 0 17px;font-size:44px}
        .canvas{border:1px solid #e1e3ec;border-radius:14px;min-height:0;height:274px;display:flex;align-items:center;justify-content:center}
        #map{width:855px!important}#map svg{height:268px}
        .legend{font-size:16px;border-top:none;min-height:46px;gap:30px}
        .legend span:before{width:20px}
        #verdict{padding:15px 22px;font-size:22px;gap:12px}
        #verdict svg{width:24px;height:24px;margin-top:4px}
        .trace{font-size:19px;line-height:1.32;gap:16px}
        .trace b{font-size:16px;width:76px}
      `;
      document.head.append(style);
    });
    await card.locator('#verdict').waitFor();
    if (!await card.evaluate(()=>document.body.scrollHeight<=630 && document.body.scrollWidth<=1200)) {
      throw Error('Preview overflow');
    }
    await card.screenshot({path});
  } finally {await card.close()}
}
