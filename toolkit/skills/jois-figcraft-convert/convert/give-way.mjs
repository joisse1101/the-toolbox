// Which uses of a tree give way when their instances put other layers of it out of place: only those that cause the shift. One use
// that cannot be an instance leaves the others of its screen as instances.

import { boxIn, offBy } from './compare.mjs';

const SAME_PX = 0.25;

export const usesIn = (node) => [...(node.use ? [node] : []), ...(node.kids ?? []).flatMap(usesIn)];

const flat = (record) => [record, ...record.children.flatMap(flat)];
const holdsUses = (record) => usesIn(record.source).length > 1;

// `instances` are the records of the instances placed in a frame, `shifted` the records of its layers that they put out of place.
// -> the instances that give way, to be tried without in the next round.
export function givingWay(instances, shifted, doc, frameId) {
  if (!instances.length || !shifted.length) return [];
  // A use that holds others goes before the ones inside it, which then stand on their own.
  const holders = (some) => (some.some(holdsUses) ? some.filter(holdsUses) : some);
  // An instance of another size than the browser shows moves what stands beside it; the one furthest off first.
  const sizeOff = ({ id, node }) => Math.max(Math.abs(doc.nodes[id].width - node.w), Math.abs(doc.nodes[id].height - node.h));
  const sized = instances.filter((record) => doc.nodes[record.id] && sizeOff(record) > SAME_PX).sort((a, b) => sizeOff(b) - sizeOff(a));
  if (sized.length) return holders(sized).slice(0, 1);
  // Otherwise one that holds a shifted layer and itself stands where it should.
  const inPlace = (record) => doc.nodes[record.id] && offBy(record.node, boxIn(doc, record.id, frameId)) <= SAME_PX;
  const holding = instances.filter((record) => inPlace(record) && flat(record).some((at) => shifted.includes(at)));
  if (holding.length) return holders(holding);
  // Otherwise the nearest to the first shifted layer.
  const [first] = shifted;
  const far = ({ node }) => Math.hypot(node.x - first.node.x, node.y - first.node.y);
  return holders([...instances].sort((a, b) => far(a) - far(b))).slice(0, 1);
}
