# Decisions

- take-it-away: How does validate find the issues a merge request closes? | `glab mr issues`; `glab api .../closes_issues` | `glab mr issues` | It is read-only, while allowing `glab api` would also allow writes.
- take-it-away: What happens when a closing issue cannot be read? | stop; name it and go on | name it and go on | The description still gives claims, and an issue in another tracker is common.
- take-it-away: Is the agent's block on `glab` part of this change? | yes; separate change | yes | The agent now tests GitLab code, so the rule for `gh` has to hold for `glab`.
- take-it-away: Is `!12` accepted as an argument? | yes; no | no | The plan names a number only.
- run: The hook missed gh and glab at the start of a later line of a command. Fix it here? | fix both; leave as a known gap | fix both | The spec says the agent calls neither, and it is one addition to the expression.
- archive: Which change? | the active changes | validate-gitlab-merge-requests | The run names it.
- archive: Sync the delta specs into the main specs? | sync; archive without syncing | sync | Run mode syncs without asking.
