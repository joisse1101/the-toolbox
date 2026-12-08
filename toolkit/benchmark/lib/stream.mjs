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

const round2 = (n) => Math.round(n * 100) / 100;
const isBudgetStop = (e) => e.subtype === 'error_max_budget_usd' || e.terminal_reason === 'budget_exhausted';
const TOKEN_KEYS = ['inputTokens', 'outputTokens', 'cacheReadInputTokens', 'cacheCreationInputTokens'];

// A session that runs agents in the background can end with several result events (one per segment). Every one carries the whole
// session's `total_cost_usd` and `modelUsage` (per model, the agents' models included); `usage` and `duration_ms` cover the segment only.
// Stop reason, subtype and errors come from the LAST result event; a budget stop counts from any of them. Cost is the largest total.
// Tokens are the last `modelUsage` summed over its models (the last `usage` when no model carries token counts).
// `measuredMinutes` is the wall-clock time the runner measured around the session; without it the segments' `duration_ms` are summed.
export function readResult(events, { measuredMinutes } = {}) {
  const results = events.filter((e) => e.type === 'result');
  if (results.length === 0) return null;
  const r = results[results.length - 1];
  const costs = results.map((e) => e.total_cost_usd).filter((c) => typeof c === 'number');
  const models = Object.values(r.modelUsage ?? {}).filter((m) => m && typeof m === 'object');
  let inputTokens;
  let outputTokens;
  if (models.some((m) => TOKEN_KEYS.some((k) => typeof m[k] === 'number'))) {
    inputTokens = models.reduce((n, m) => n + (m.inputTokens ?? 0) + (m.cacheReadInputTokens ?? 0) + (m.cacheCreationInputTokens ?? 0), 0);
    outputTokens = models.reduce((n, m) => n + (m.outputTokens ?? 0), 0);
  } else {
    const u = r.usage ?? {};
    inputTokens = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    outputTokens = u.output_tokens ?? 0;
  }
  const durations = results.map((e) => e.duration_ms).filter((d) => typeof d === 'number');
  let minutes = null;
  if (typeof measuredMinutes === 'number') minutes = round2(measuredMinutes);
  else if (durations.length) minutes = round2(durations.reduce((a, d) => a + d, 0) / 60000);
  const budgetResults = results.filter(isBudgetStop);
  return {
    costUsd: costs.length ? Math.max(...costs) : null,
    inputTokens,
    outputTokens,
    minutes,
    subtype: r.subtype ?? null,
    terminalReason: r.terminal_reason ?? null,
    isError: Boolean(r.is_error),
    errors: Array.isArray(r.errors) ? r.errors : [],
    budgetStop: budgetResults.length > 0,
    budgetErrors: budgetResults.flatMap((e) => (Array.isArray(e.errors) ? e.errors : [])),
  };
}

export const readRun = (events, options) => ({ init: readInit(events), calls: readAgentCalls(events), result: readResult(events, options) });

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
