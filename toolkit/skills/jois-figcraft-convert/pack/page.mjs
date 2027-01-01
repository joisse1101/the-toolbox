// Turns the page code FigCraft gives for a frame into a page that opens from disk: a document around it, the images as files beside
// it, and the few styles a browser needs so that it draws the layers where FigCraft does.

import { imageFile } from './images.mjs';
import { imagePaints, shownLayers } from './read.mjs';

// The sizes of layers count their borders and padding, and a browser adds margins to paragraphs of its own.
const BASE = '* { margin: 0; padding: 0; box-sizing: border-box; } body { background: #FFFFFF; } p { white-space: pre-wrap; }';
const DRAWING = /data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)/g;
const TEXT_TAG = /<(?:p|ul|ol) class="[^"]*"/g;

// A text keeps the box of its layer: the browser may draw with another font than FigCraft, and that must not move what follows.
function textStyle({ width, height, lines, auto, lineHeight }) {
  return [
    ...(auto ? ['white-space: pre'] : []),
    `width: ${width}px`,
    ...(String(lineHeight ?? 'Auto') === 'Auto' ? [`line-height: ${Math.round((height / lines) * 100) / 100}px`] : []),
  ].join('; ');
}

// -> { html, files: [[name, bytes]] of the drawings taken out of the code, problems: [sentence] }
export function pageOf({ stem, code, root, images }, { texts }) {
  const problems = [];
  const files = [];
  const end = code.indexOf('<style>');
  let body = code.slice(0, end < 0 ? code.length : end).replace(/<!--[\s\S]*?-->/g, '').trimEnd();
  let styles = (end < 0 ? '' : code.slice(end)).replace(/\/\*[\s\S]*?\*\//g, '').trimEnd();

  body = body.replace(DRAWING, (_, data) => {
    const file = imageFile(Buffer.from(data, 'base64'), 'svg');
    files.push([file.name, file.bytes]);
    return file.name;
  });

  // The code calls every picture by one name, and lists them in the order of the layers.
  const pictures = shownLayers(root).flatMap((node) => imagePaints(node).map((paint) => images.names.get(paint.image)));
  const named = styles.match(/url\(image\.png\)/g)?.length ?? 0;
  if (named === pictures.length && pictures.every(Boolean)) {
    let next = 0;
    styles = styles.replace(/url\(image\.png\)/g, () => `url(${pictures[next++]})`);
  } else problems.push('the images of the page could not be matched to their files');

  if ((body.match(TEXT_TAG)?.length ?? 0) === texts.length) {
    let next = 0;
    body = body.replace(TEXT_TAG, (tag) => `${tag} style="${textStyle(texts[next++])}"`);
  }
  styles = styles.replace(/font-family: ("[^"\n]*");/g, 'font-family: $1, sans-serif;');

  if (/(?:src|href)="(?:https?:)?\/\/|url\(\s*["']?(?:https?:)?\/\//i.test(body + styles)) problems.push('the page loads a remote address');
  const clip = root.explicit?.clip ? ' body > div:first-child { overflow: hidden; }' : '';
  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${stem}</title>
<style>${BASE}${clip}</style>
</head>
<body>
${body}
${styles}
</body>
</html>
`;
  return { html, files, problems };
}
