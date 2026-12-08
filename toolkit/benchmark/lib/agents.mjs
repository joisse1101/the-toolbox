// The toolkit's agent files: which agents exist, the model each declares, and the project copy an arm writes its model into.
import fs from 'node:fs';
import path from 'node:path';

export function listAgents(agentsDir) {
  return fs.readdirSync(agentsDir).filter((n) => n.endsWith('.md')).map((n) => n.slice(0, -3)).sort();
}

const MODEL_LINE = /^model:[ \t]*(\S+)[ \t]*$/m;

// The frontmatter block of a file, or '' when it has none. A model line elsewhere in the body is never read.
function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  return m ? m[1] : '';
}

export function agentModel(text) {
  const m = MODEL_LINE.exec(frontmatter(text));
  return m ? m[1] : null;
}

export function readAgentModel(agentsDir, name) {
  const file = path.join(agentsDir, `${name}.md`);
  return fs.existsSync(file) ? agentModel(fs.readFileSync(file, 'utf8')) : null;
}

// The model each toolkit agent declares, as { name: model }.
export function agentFileModels(agentsDir) {
  return Object.fromEntries(listAgents(agentsDir).map((n) => [n, readAgentModel(agentsDir, n)]));
}

// Text of an agent file with its frontmatter model set to `model`. Never touches the body.
export function withAgentModel(text, model) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) throw new Error('agent file has no frontmatter');
  const block = MODEL_LINE.test(m[1]) ? m[1].replace(MODEL_LINE, `model: ${model}`) : `${m[1]}\nmodel: ${model}`;
  return text.replace(m[1], () => block);
}

// Writes the arm's models into the project copies of the agent files (never the toolkit's own files). Returns the files written.
export function writeArmAgentModels(projectAgentsDir, agents) {
  const written = [];
  for (const [name, model] of Object.entries(agents)) {
    const file = path.join(projectAgentsDir, `${name}.md`);
    fs.writeFileSync(file, withAgentModel(fs.readFileSync(file, 'utf8'), model));
    written.push(file);
  }
  return written;
}
