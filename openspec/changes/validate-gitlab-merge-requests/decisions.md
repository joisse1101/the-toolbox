# Decisions

- take-it-away: How does validate find the issues a merge request closes? | `glab mr issues`; `glab api .../closes_issues` | `glab mr issues` | It is read-only, while allowing `glab api` would also allow writes.
- take-it-away: What happens when a closing issue cannot be read? | stop; name it and go on | name it and go on | The description still gives claims, and an issue in another tracker is common.
- take-it-away: Is the agent's block on `glab` part of this change? | yes; separate change | yes | The agent now tests GitLab code, so the rule for `gh` has to hold for `glab`.
- take-it-away: Is `!12` accepted as an argument? | yes; no | no | The plan names a number only.
