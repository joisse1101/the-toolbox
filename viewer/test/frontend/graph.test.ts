import test from 'node:test';
import assert from 'node:assert/strict';
import type { Story } from '#shared/types.ts';
import type { GraphItem, GraphLayout } from '#frontend/src/tools/backlog/features/graph/graph.ts';
import { layoutGraph, withOtherStories, visibleUnresolved, relatedIds, fitView, zoomAt, panBy, toGraphPoint, MIN_ZOOM, MAX_ZOOM } from '#frontend/src/tools/backlog/features/graph/graph.ts';

let n = 0;
const story = (code: string, dependsOn: string[] = []): GraphItem => ({ id: ++n, code, dependsOn });
const layerOf = (g: GraphLayout, s: GraphItem) => g.nodes.find((x) => x.id === s.id)!.layer;
const rowOf = (g: GraphLayout, s: GraphItem) => g.nodes.find((x) => x.id === s.id)!.row;
const ids = (list: GraphItem[]) => list.map((s) => s.id);

test('layout: a chain puts each story right of its dependency', () => {
  const a = story('A-1'), b = story('A-2', ['A-1']), c = story('A-3', ['A-2']);
  const g = layoutGraph([c, b, a]);
  assert.deepEqual([a, b, c].map((s) => layerOf(g, s)), [0, 1, 2]);
  assert.deepEqual(g.edges.map((e) => [e.from, e.to]).sort(), [[b.id, a.id], [c.id, b.id]].sort());
  assert.equal(g.cyclic, false);
  assert.ok(g.edges.every((e) => !e.back));
});

test('layout: a diamond uses the longest path', () => {
  const a = story('A-1'), b = story('A-2', ['A-1']), c = story('A-3', ['A-1']), d = story('A-4', ['A-2', 'A-3', 'A-1']);
  const g = layoutGraph([a, b, c, d]);
  assert.deepEqual([a, b, c, d].map((s) => layerOf(g, s)), [0, 1, 1, 2]);
  assert.notEqual(rowOf(g, b), rowOf(g, c));
});

test('layout: several roots share layer 0 in file order', () => {
  const a = story('A-1'), b = story('B-1'), c = story('C-1', ['B-1', 'A-1']);
  const g = layoutGraph([a, b, c]);
  assert.deepEqual([layerOf(g, a), layerOf(g, b), layerOf(g, c)], [0, 0, 1]);
  assert.deepEqual([rowOf(g, a), rowOf(g, b)], [0, 1]);
});

test('layout: rows follow the dependencies to reduce crossings', () => {
  const a = story('A-1'), b = story('A-2'), c = story('A-3', ['A-2']), d = story('A-4', ['A-1']), e = story('A-5', ['A-3', 'A-4']);
  const g = layoutGraph([a, b, c, d, e]);
  assert.ok(rowOf(g, d) < rowOf(g, c)); // d hangs off a (row 0), c off b (row 1)
  assert.ok(rowOf(g, a) < rowOf(g, b));
});

test('clusters: unrelated chains are separate, largest first', () => {
  const p = story('P-1'), q = story('P-2', ['P-1']);
  const a = story('A-1'), b = story('A-2', ['A-1']), c = story('A-3', ['A-2']);
  const g = layoutGraph([p, q, a, b, c]);
  assert.deepEqual(g.clusters, [{ index: 0, size: 3, rows: 1 }, { index: 1, size: 2, rows: 1 }]);
  const clusterOf = (s: GraphItem) => g.nodes.find((x) => x.id === s.id)!.cluster;
  assert.deepEqual([a, b, c].map(clusterOf), [0, 0, 0]);
  assert.deepEqual([p, q].map(clusterOf), [1, 1]);
});

test('clusters: ties keep the order of the first story; sizes order 5, 3, 2', () => {
  const chain = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => story(`${prefix}-${i + 1}`, i ? [`${prefix}-${i}`] : []));
  const two = chain('B', 2), five = chain('C', 5), three = chain('D', 3), alsoTwo = chain('E', 2);
  const g = layoutGraph([...two, ...alsoTwo, ...three, ...five]);
  assert.deepEqual(g.clusters.map((c) => c.size), [5, 3, 2, 2]);
  assert.equal(g.nodes.find((x) => x.id === two[0].id)!.cluster, 2);
  assert.equal(g.nodes.find((x) => x.id === alsoTwo[0].id)!.cluster, 3);
});

test('clusters: a link joins two clusters and removing it splits them', () => {
  const a = story('A-1'), b = story('A-2', ['A-1']), p = story('P-1'), q = story('P-2', ['P-1']);
  assert.equal(layoutGraph([a, b, p, q]).clusters.length, 2);
  const joined = { ...p, dependsOn: ['A-2'] };
  assert.equal(layoutGraph([a, b, joined, q]).clusters.length, 1);
});

test('routing: an edge skipping a layer gets a lane that no node uses', () => {
  const a = story('A-1'), b = story('A-2', ['A-1']), c = story('A-3', ['A-2', 'A-1']);
  const g = layoutGraph([a, b, c]);
  const long = g.edges.find((e) => e.from === c.id && e.to === a.id)!;
  const short = g.edges.find((e) => e.from === c.id && e.to === b.id)!;
  assert.deepEqual(short.via, []);
  assert.equal(long.via.length, 1);
  assert.equal(long.via[0].layer, 1);
  assert.notEqual(long.via[0].row, rowOf(g, b));
  assert.equal(g.clusters[0].rows, 2);
});

test('routing: lanes of different edges in a layer do not share a row', () => {
  const a = story('A-1'), b = story('A-2', ['A-1']), c = story('A-3', ['A-2']), d = story('A-4', ['A-3', 'A-1']), e = story('A-5', ['A-3', 'A-1']);
  const g = layoutGraph([a, b, c, d, e]);
  const lanes = g.edges.flatMap((x) => x.via.map((v) => `${v.layer}:${v.row}`));
  const nodesAt = g.nodes.map((x) => `${x.layer}:${x.row}`);
  assert.equal(new Set(lanes).size, lanes.length);
  assert.ok(lanes.every((lane) => !nodesAt.includes(lane)));
});

test('routing: a back edge in a cycle gets no lane', () => {
  const a = story('A-1', ['A-3']), b = story('A-2', ['A-1']), c = story('A-3', ['A-2']);
  const g = layoutGraph([a, b, c]);
  assert.equal(g.clusters.length, 1);
  assert.ok(g.edges.every((e) => e.via.length === 0 || !e.back));
});

test('layout: unlinked and ID-less stories are listed apart', () => {
  const a = story('A-1'), b = story('A-2', ['A-1']), lone = story('B-1'), none = story('', ['A-1']);
  const g = layoutGraph([lone, a, none, b]);
  assert.deepEqual(ids(g.unlinked), [lone.id, none.id]);
  assert.deepEqual(g.nodes.map((x) => x.id).sort(), [a.id, b.id].sort());
});

test('layout: a dangling reference is reported; resolvable links still draw', () => {
  const a = story('A-1', ['Z-9']), b = story('A-2', ['A-1', 'Z-8']);
  const g = layoutGraph([a, b]);
  assert.deepEqual(g.unresolved, [{ from: a.id, code: 'Z-9' }, { from: b.id, code: 'Z-8' }]);
  assert.equal(g.nodes.length, 2);
  assert.equal(g.edges.length, 1);
});

test('layout: a self-reference is ignored but counts as a cycle', () => {
  const a = story('A-1', ['A-1']);
  const g = layoutGraph([a]);
  assert.equal(g.cyclic, true);
  assert.deepEqual(g.edges, []);
  assert.deepEqual(ids(g.unlinked), [a.id]);
});

test('layout: a cycle still gives a finite layout and a back edge', () => {
  const a = story('A-1', ['A-3']), b = story('A-2', ['A-1']), c = story('A-3', ['A-2']);
  const g = layoutGraph([a, b, c]);
  assert.equal(g.cyclic, true);
  assert.equal(g.nodes.length, 3);
  assert.equal(g.edges.length, 3);
  assert.equal(g.edges.filter((e) => e.back).length, 1);
  assert.ok(g.nodes.every((x) => Number.isInteger(x.layer) && Number.isInteger(x.row)));
});

test('layout: duplicate codes resolve to the first story', () => {
  const a = story('A-1'), a2 = story('A-1'), b = story('A-2', ['A-1']);
  const g = layoutGraph([a, a2, b]);
  assert.deepEqual(g.edges.map((e) => [e.from, e.to]), [[b.id, a.id]]);
  assert.deepEqual(ids(g.unlinked), [a2.id]);
});

test('relatedIds: transitive dependencies and dependents, not the story or siblings', () => {
  const a = story('A-1'), b = story('A-2', ['A-1']), c = story('A-3', ['A-2']), d = story('A-4', ['A-1']), e = story('B-1');
  const g = layoutGraph([a, b, c, d, e]);
  assert.deepEqual([...relatedIds(g.edges, b.id)].sort(), [a.id, c.id].sort());
  assert.deepEqual([...relatedIds(g.edges, a.id)].sort(), [b.id, c.id, d.id].sort());
  assert.equal(relatedIds(g.edges, e.id).size, 0);
});

test('relatedIds: terminates on a cycle', () => {
  const a = story('A-1', ['A-2']), b = story('A-2', ['A-1']);
  const g = layoutGraph([a, b]);
  assert.deepEqual([...relatedIds(g.edges, a.id)], [b.id]);
});

test('fitView: shrinks a large graph to fit, centres a small one at 1:1', () => {
  const big = fitView({ width: 2000, height: 500 }, { width: 1000, height: 600 }, 0);
  assert.equal(big.k, 0.5);
  assert.deepEqual([big.x, big.y], [0, 175]);
  const small = fitView({ width: 100, height: 100 }, { width: 500, height: 300 }, 0);
  assert.deepEqual(small, { k: 1, x: 200, y: 100 });
  assert.deepEqual(fitView({ width: 0, height: 0 }, { width: 500, height: 300 }), { x: 0, y: 0, k: 1 });
});

test('zoomAt: keeps the point under the pointer fixed and clamps the zoom', () => {
  const view = { x: 10, y: 20, k: 1 };
  const point = { x: 200, y: 100 };
  const before = toGraphPoint(view, point);
  const zoomed = zoomAt(view, point, 2);
  assert.equal(zoomed.k, 2);
  assert.deepEqual(toGraphPoint(zoomed, point), before);
  assert.equal(zoomAt(view, point, 1000).k, MAX_ZOOM);
  assert.equal(zoomAt(view, point, 0.0001).k, MIN_ZOOM);
});

test('panBy: moves the view without changing the zoom', () => {
  assert.deepEqual(panBy({ x: 1, y: 2, k: 1.5 }, 10, -5), { x: 11, y: -3, k: 1.5 });
});

// Stories of several backlogs for the dashed-node tests.
let nextStoryId = 1000;
const full = (code: string, title: string, dependsOn: string[] = []): Story => ({
  id: ++nextStoryId, cells: [], code, dependsOn, ambiguous: [], epic: 'E', codedEpic: 'E', feature: '', title,
  asA: '', iWant: '', soThat: '', points: '', notes: '', benched: false, frozen: false, noDesign: false, criteria: [],
  rawUserStory: null, rawCriteria: null, clarifications: [], rawClarifications: null,
});
const backlog = (name: string, stories: Story[]) => ({ name, stories });
const arrows = (items: GraphItem[]) => layoutGraph(items).edges.map((e) => {
  const code = (id: number) => items.find((s) => s.id === id)!.code;
  return `${code(e.from)}>${code(e.to)}`;
}).sort();

test('withOtherStories: a dependency becomes a negative-id item with no arrow of its own', () => {
  const mine = full('B1-IAM-0004', 'Mine', ['B3-BIL-0002']);
  const items = withOtherStories([mine], [backlog('payments', [full('B3-BIL-0002', 'Export invoices', ['B3-BIL-0001']), full('B3-BIL-0001', 'Other')])]);
  assert.equal(items.length, 2);
  const extra = items[1]! as GraphItem & { backlog: string; title: string };
  assert.ok(extra.id < 0);
  assert.deepEqual([extra.code, extra.backlog, extra.title, extra.dependsOn], ['B3-BIL-0002', 'payments', 'Export invoices', []]);
  assert.deepEqual(arrows(items), ['B1-IAM-0004>B3-BIL-0002']);
});

test('withOtherStories: a dependent becomes one item that keeps only its open-backlog entries', () => {
  const mine = full('B1-IAM-0004', 'Mine');
  const dependent = full('B2-REP-0002', 'Report', ['B1-IAM-0004', 'B2-REP-0001', 'B3-BIL-0002']);
  const items = withOtherStories([mine], [backlog('reporting', [dependent, full('B2-REP-0001', 'Sibling')]), backlog('payments', [full('B3-BIL-0002', 'Pay')])]);
  assert.equal(items.length, 2);
  assert.deepEqual(items[1]!.dependsOn, ['B1-IAM-0004']);
  assert.deepEqual(arrows(items), ['B2-REP-0002>B1-IAM-0004']);
});

test('withOtherStories: links between two other backlogs are left out', () => {
  const items = withOtherStories([full('B1-IAM-0001', 'Mine')], [
    backlog('reporting', [full('B2-REP-0001', 'R', ['B3-BIL-0001'])]), backlog('payments', [full('B3-BIL-0001', 'P')]),
  ]);
  assert.equal(items.length, 1);
});

test('withOtherStories: a link to an existing story of another backlog is not unresolved, a missing one still is', () => {
  const mine = full('B1-IAM-0004', 'Mine', ['B3-BIL-0002', 'B3-BIL-0099']);
  const items = withOtherStories([mine], [backlog('payments', [full('B3-BIL-0002', 'Export invoices')])]);
  assert.deepEqual(layoutGraph(items).unresolved, [{ from: mine.id, code: 'B3-BIL-0099' }]);
});

test('withOtherStories: a cycle through another backlog sets cyclic', () => {
  const mine = full('B1-IAM-0001', 'Mine', ['B3-BIL-0002']);
  const items = withOtherStories([mine], [backlog('payments', [full('B3-BIL-0002', 'Pay', ['B1-IAM-0001'])])]);
  const g = layoutGraph(items);
  assert.equal(items.length, 2);
  assert.equal(g.cyclic, true);
  assert.deepEqual(arrows(items), ['B1-IAM-0001>B3-BIL-0002', 'B3-BIL-0002>B1-IAM-0001']);
});

test('withOtherStories: two linked stories, one migrated, seen from both backlogs', () => {
  // core kept B1-IAM-0004 (was 0005), which depends on the migrated story, now B3-IAM-0007 in payments.
  const core = full('B1-IAM-0004', 'Kept', ['B3-IAM-0007']);
  const moved = full('B3-IAM-0007', 'Moved');
  const fromCore = withOtherStories([core], [backlog('payments', [full('B3-IAM-0007', 'Moved')])]);
  assert.deepEqual(arrows(fromCore), ['B1-IAM-0004>B3-IAM-0007']);
  const extra = fromCore[1]! as GraphItem & { backlog: string };
  assert.equal(extra.backlog, 'payments');

  const fromPayments = withOtherStories([moved], [backlog('core', [full('B1-IAM-0004', 'Kept', ['B3-IAM-0007'])])]);
  assert.deepEqual(arrows(fromPayments), ['B1-IAM-0004>B3-IAM-0007']);
  assert.equal((fromPayments[1]! as GraphItem & { backlog: string }).backlog, 'core');
});

test('visibleUnresolved: lists every code when all backlogs are read', () => {
  const list = [{ from: 1, code: 'B3-BIL-0099' }, { from: 1, code: 'B1-IAM-0099' }];
  assert.deepEqual(visibleUnresolved(list, 'B1', 0), list);
});

test('visibleUnresolved: while a backlog is unreadable, keeps only codes of the open backlog', () => {
  const list = [{ from: 1, code: 'B3-BIL-0099' }, { from: 1, code: 'B1-IAM-0099' }];
  assert.deepEqual(visibleUnresolved(list, 'B1', 1), [{ from: 1, code: 'B1-IAM-0099' }]);
});
