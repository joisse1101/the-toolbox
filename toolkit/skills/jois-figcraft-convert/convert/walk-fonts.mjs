// Runs in the browser tool beside the page script: asks the browser which font drew each symbol, because a font list does not tell that,
// and names that font for the symbol's text layer. It runs as source text, so it uses nothing from outside itself.

export async function nameSymbolFonts(page, nodes) {
  const found = [];
  const visit = (node) => {
    if (node.symbol) found.push(node);
    (node.kids ?? []).forEach(visit);
  };
  nodes.forEach(visit);
  if (!found.length) return;
  const client = await page.context().newCDPSession(page);
  const known = new Map();
  try {
    await client.send('DOM.enable');
    await client.send('CSS.enable');
    for (const node of found) {
      const asked = { list: node.css, weight: node.style.weight, size: node.style.size, text: node.lines[0].text };
      const key = JSON.stringify(asked);
      if (!known.has(key)) {
        await page.evaluate(({ list, weight, size, text }) => {
          const probe = document.createElement('span');
          probe.id = 'fc-probe';
          Object.assign(probe.style, { fontFamily: list, fontWeight: weight, fontSize: `${size}px` });
          probe.textContent = text;
          document.body.append(probe);
        }, asked);
        const { root } = await client.send('DOM.getDocument');
        const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#fc-probe' });
        let fonts = [];
        // The browser names no font for text it has not laid out and drawn yet, which happens now and then in a page that is read beside
        // others. Asked again after a moment it does, so the answer does not depend on how busy the computer is.
        for (let attempt = 0; !fonts.length && attempt < 20; attempt++) {
          if (attempt) await page.evaluate(() => new Promise((done) => setTimeout(done, 50)));
          await page.evaluate(() => document.getElementById('fc-probe').getBoundingClientRect().width);
          ({ fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId }));
        }
        // The font that drew the most glyphs is the one of the symbol.
        known.set(key, fonts.sort((a, b) => b.glyphCount - a.glyphCount)[0]?.familyName);
        await page.evaluate(() => document.getElementById('fc-probe').remove());
      }
      if (known.get(key)) node.style.family = known.get(key);
      delete node.css;
    }
  } finally {
    await client.detach();
  }
}
