// Binds the colours of built layers to the variables of the tokens their source uses. A colour is bound only when it is still the
// token's own, so a shade made from a token stays a plain colour.

import { allRecords } from './build.mjs';

const byte = (value) => Math.round(value * 255).toString(16).padStart(2, '0');
const hexOf = ({ color, opacity }) => `#${byte(color.r)}${byte(color.g)}${byte(color.b)}${byte(color.a * (opacity ?? 1))}`;

const layersIn = (doc, id) => (doc.nodes[id].children ?? []).flatMap((child) => [child, ...layersIn(doc, child)]);

// `tokens` is { name: { id, value: '#rrggbbaa' in the default mode } }, `doc` the document that holds the placed layers. -> commands
export function bindCommands(record, tokens, doc) {
  const commands = [];
  const bind = (id, field, name) => {
    const token = tokens[name];
    const paint = doc.nodes[id]?.[field === 'fill' ? 'fills' : 'strokes']?.[0];
    if (token && paint?.color && hexOf(paint) === token.value) commands.push({ command: 'variable.bind', params: { ids: [id], field, variable: token.id } });
  };
  for (const { id, node, sideIds, drawing } of allRecords(record)) {
    for (const [field, name] of Object.entries(node.bound ?? {})) if (field !== 'sides') bind(id, field, name);
    // Sides of different colours are thin boxes of their own.
    if (node.bound?.sides && sideIds) sideIds.forEach((side, i) => bind(side, 'fill', node.bound.sides[i]));
    if (drawing && node.drawingColors) {
      for (const layer of layersIn(doc, id)) {
        for (const [field, paints] of [['fill', doc.nodes[layer].fills], ['stroke', doc.nodes[layer].strokes]]) {
          if (paints?.[0]?.color) bind(layer, field, node.drawingColors[hexOf(paints[0])]);
        }
      }
    }
  }
  return commands;
}
