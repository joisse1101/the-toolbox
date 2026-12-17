# Proposal

## Why

`/jois-code:validate` tests a slice or a PR against what it claims, but an OpenSpec change gets no such check: the command refuses a change name, and `/jois-code:review` runs only its static half. A change already states what must be true, as WHEN/THEN scenarios in its spec deltas, so those scenarios can be tested the same way. This is also the first of three changes toward running an OpenSpec change unattended from apply to PR-ready, which is only safe when something checks the result against the specs.

## What Changes

- `/jois-code:validate change <name>` is a third form. It builds one claim per scenario of the change's spec deltas and one per removed requirement, then tests them with the same checkout, agents and verdicts as the other forms.
- The change form stops before testing when the change is missing, archived or fails `openspec validate --strict`. A change that declares `skip_specs` has no claims, and the command says so.
- A scenario that only instructs Claude (the text of a command, skill, rule or agent file) is never `met` because the words are there. It is `not met` when the instruction is missing or contradicts the scenario. Otherwise it is `could not test`, naming the line that holds the instruction, so the user can check it by hand.
- A change run writes `validation.md` into the change's folder. Its `Validated:` line has three values: `yes` (every claim met), `partly` (nothing failed, but some claims could not be tested) and `no` (a claim is not met). Slices keep their stricter yes or no.
- `/jois-code:review change <name>` reviews the current branch and runs validate's change form as its behavioural check. A branch with no stated intent is asked for a slice, a change or a PR number.
- The rule that review runs only its static check for an OpenSpec change is replaced.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-validation`: validate also takes its intent from an OpenSpec change, with rules for its claims, its result file and what counts as validated.
- `code-review-command`: review accepts `change <name>` and runs both checks for an OpenSpec change.

## Impact

- `toolkit/commands/jois-code/validate.md` and `toolkit/commands/jois-code/review.md`: the new form, steps and allowed tools (`openspec validate` and `openspec list`, both read-only).
- `toolkit/agents/code-validator.md`: the rule for scenarios that only instruct Claude.
- `toolkit/tests/test_validate_command.py`, `test_review_command.py` and `test_code_validator.py`.
- The change form needs the `openspec` CLI. The slice and PR forms do not.
- Not changed: `/jois-code:run`, `/jois-code:apply`, `/opsx:*`, the OpenSpec guidance in `openspec/config.yaml`, `/jois-git:write-pr` and the commit rule. The two follow-up changes cover them.
- An installed copy changes only after the user reinstalls the toolkit.

Wiki pages:

- modified wiki/Workflow.md
- modified wiki/toolkit/Toolkit-Guide.md
- modified wiki/toolkit/Command-Details.md
- modified wiki/toolkit/Task-Agent.md
- modified wiki/toolkit/Task-Recipes.md
