// Whether the design system came over whole: its own list of tokens, components and documents against what the file holds, and the
// section of the report that says so.

const worst = (results) => (results.some((r) => r === 'poor' || r === 'not converted') ? 'poor' : results.includes('not checked') ? 'not checked' : 'good');

// `doc` is the converted file as JSON, `results` one { name, result, reasons } for each component of the system's list.
export function summarize({ system, plan, results, documents, doc, pageId, missingFonts = [], dropped = [], seconds }) {
  const inFile = (doc.variables?.variables ?? []).map((v) => v.name);
  const styles = (doc.styles ?? []).map((s) => s.name);
  const page = (doc.nodes[pageId].children ?? []).map((id) => doc.nodes[id]);
  const components = new Map(page.filter((n) => n.type === 'component' || n.type === 'componentSet').map((n) => [n.name, n]));
  const written = new Set(page.filter((n) => n.markdown !== undefined).map((n) => n.name));
  const names = system.components.map((c) => c.name);
  const missingComponents = names.filter((name) => !components.has(name));
  const missingDocuments = documents.filter((d) => !written.has(d.name)).map((d) => d.name);
  const unmatched = [...plan.unmatched, ...plan.sources.filter((name) => !inFile.includes(name) && !styles.includes(name) && !plan.unmatched.some((u) => u.name === name)).map((name) => ({ name, reason: 'it is not in the file' }))];
  const variants = [...components.values()].reduce((total, c) => total + (c.type === 'componentSet' ? c.children.length : 1), 0);

  return {
    name: system.name,
    result: missingComponents.length || missingDocuments.length ? 'poor' : worst(results.map((r) => r.result)),
    tokens: { source: plan.sources.length, file: plan.sources.length - unmatched.length, variables: inFile.length, styles: styles.length },
    components: { source: names.length, file: names.length - missingComponents.length, variants, missing: missingComponents, results },
    documents: { source: documents.length, file: documents.length - missingDocuments.length, missing: missingDocuments },
    unmatched,
    noRules: system.components.filter((c) => c.readme === null).map((c) => c.name),
    others: system.others,
    notes: plan.effects.flatMap((e) => (e.note ? [e.note] : [])),
    missingFonts: [...new Set(missingFonts)],
    dropped,
    bound: results.reduce((total, r) => total + (r.bound ?? 0), 0),
    seconds,
  };
}

// What the report says of a design system that could not be looked at.
export const uncheckedSystem = (system, reason) => ({
  name: system.name,
  result: 'not checked',
  components: { results: system.components.map(({ name }) => ({ name, result: 'not checked', reasons: [reason] })) },
});

export function systemLines(summary) {
  const { tokens, components, documents } = summary;
  const lines = ['', '## Design system', '', `${summary.name}: ${summary.result}`];
  if (tokens) {
    lines.push(`Tokens: ${tokens.source} in the source, ${tokens.file} in the file (${tokens.variables} variables, ${tokens.styles} styles)`);
    lines.push(`Components: ${components.source} in the source, ${components.file} in the file (${components.variants} variants)`);
    lines.push(`Documents: ${documents.source} in the source, ${documents.file} in the file`);
    lines.push(`Values of components bound to a token: ${summary.bound}`);
  }
  lines.push('');
  for (const { name, result, reasons = [], notes = [] } of components.results) {
    lines.push(`- ${name}: ${result}${reasons.length ? ` - ${reasons.join('; ')}` : ''}`);
    if (notes.length) lines.push(`  - looks different, which does not count: ${[...new Set(notes)].sort().join(', ')}`);
  }
  const listed = (title, items) => items?.length && lines.push('', `${title}:`, ...items.map((item) => `- ${item}`));
  listed('Missing components', components.missing);
  listed('Missing documents', documents?.missing);
  listed('Tokens that became neither a variable nor a style', summary.unmatched?.map((u) => `${u.name}: ${u.reason}`));
  listed('Components without written rules', summary.noRules);
  listed('Taken whole, because their examples could not be told apart', components.results.filter((r) => r.whole).map((r) => r.name));
  listed('Previews that are no component in the list of the system', summary.others);
  listed('Not carried over', [...(summary.notes ?? []), ...(summary.dropped ?? []), ...(summary.missingFonts?.length ? [`fonts that are not on this computer: ${summary.missingFonts.join(', ')}`] : [])]);
  return lines;
}
