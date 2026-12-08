// Reads a `claude -p --output-format stream-json --verbose` stream and checks that a run used the arm's models.
// Shapes follow the spike (Claude Code 2.1.337): the first init event counts, an Agent call is an assistant `tool_use` item named Agent (or Task),
// the subagent's own messages are assistant events whose top-level parent_tool_use_id is that call's id, and the result event holds cost and usage.

// Parses stream text line by line. With `lenient`, a last line that is not JSON (a stream cut by a timeout) is dropped; any other bad line throws.
export function parseStream(text, { lenient = false } = {}) {
  const lines = text.split(/\r?\n/);
  const events = [];
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    try {
      events.push(JSON.parse(line));
    } catch (e) {
      const last = lines.slice(i + 1).every((l) => !l.trim());
      if (!(lenient && last)) throw new Error(`stream line ${i + 1} is not JSON: ${e.message}`);
    }
  });
  return events;
}

const names = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : x?.name)).filter(Boolean) : []);

// The init event gives names only: commands, skills and agents carry no source (the spike found none). Plugins carry name, path and source.
export function readInit(events) {
  const init = events.find((e) => e.type === 'system' && e.subtype === 'init');
  if (!init) return null;
  return {
    model: init.model ?? null,
    claudeCodeVersion: init.claude_code_version ?? null,
    commands: names(init.slash_commands),
    skills: names(init.skills),
    agents: names(init.agents),
    tools: names(init.tools),
    plugins: Array.isArray(init.plugins) ? init.plugins.map((p) => ({ name: p.name, source: p.source ?? null })) : [],
    note: 'The init event lists commands, skills and agents by name only, with no source (user or project); plugins carry a source.',
  };
}

// One entry per Agent call: id, agent type, whether a `model` was passed (and its value) and the models of the messages that carry its parent id.
export function readAgentCalls(events) {
  const calls = [];
  for (const e of events) {
    if (e.type !== 'assistant' || e.parent_tool_use_id) continue;
    for (const item of e.message?.content ?? []) {
      if (item?.type === 'tool_use' && (item.name === 'Agent' || item.name === 'Task')) {
        const input = item.input ?? {};
        calls.push({ id: item.id, agent: input.subagent_type ?? null, passedModel: Object.hasOwn(input, 'model'), passedModelValue: input.model ?? null, models: [] });
      }
    }
  }
  for (const e of events) {
    if (e.type !== 'assistant' || !e.parent_tool_use_id) continue;
    const call = calls.find((c) => c.id === e.parent_tool_use_id);
    const model = e.message?.model;
    if (call && model && !call.models.includes(model)) call.models.push(model);
  }
  return calls;
}

export function readResult(events) {
  const r = [...events].reverse().find((e) => e.type === 'result');
  if (!r) return null;
  const u = r.usage ?? {};
  return {
    costUsd: r.total_cost_usd ?? null,
    inputTokens: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    outputTokens: u.output_tokens ?? 0,
    minutes: typeof r.duration_ms === 'number' ? Math.round((r.duration_ms / 60000) * 100) / 100 : null,
    subtype: r.subtype ?? null,
    terminalReason: r.terminal_reason ?? null,
    isError: Boolean(r.is_error),
    errors: Array.isArray(r.errors) ? r.errors : [],
  };
}

export const readRun = (events) => ({ init: readInit(events), calls: readAgentCalls(events), result: readResult(events) });

// An arm model is an alias (opus, sonnet, haiku) or a full id. An alias matches any model id that contains it.
export function modelMatches(armModel, actualModel) {
  if (!armModel || !actualModel) return false;
  return actualModel.toLowerCase().includes(armModel.toLowerCase());
}

// Valid only when every dispatched agent ran on its arm's model and no Agent call passed a `model`.
// arm = { orchestrator, agents: { name: model } }. fileModels = { name: model } from the toolkit's agent files: an agent the arm does not name keeps its file's model.
// Messages with no parent id (the orchestrator and Claude Code's own background calls) are not checked, apart from the init event's model against the orchestrator.
export function checkValidity(run, arm, fileModels = {}) {
  const reasons = [];
  if (!run.init) reasons.push('the stream has no init event');
  else if (!modelMatches(arm.orchestrator, run.init.model)) reasons.push(`the session ran on ${run.init.model}, the arm says ${arm.orchestrator}`);
  if (!run.result) reasons.push('the stream has no result event');
  for (const call of run.calls) {
    const label = call.agent ?? 'an agent';
    if (call.passedModel) reasons.push(`the Agent call to ${label} passed a model argument (${call.passedModelValue})`);
    const expected = call.agent in arm.agents ? arm.agents[call.agent] : fileModels[call.agent] ?? null;
    if (call.models.length === 0) {
      reasons.push(`the model of agent ${label} could not be seen: no message carries its parent_tool_use_id`);
    } else if (expected) {
      for (const model of call.models) {
        if (!modelMatches(expected, model)) reasons.push(`agent ${label} ran on ${model}, the arm says ${expected}`);
      }
    }
  }
  for (const name of Object.keys(arm.agents)) {
    if (!run.calls.some((c) => c.agent === name)) reasons.push(`agent ${name} never ran`);
  }
  return { valid: reasons.length === 0, reasons };
}
