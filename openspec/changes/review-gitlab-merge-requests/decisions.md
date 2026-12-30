# Decisions

- take-it-away: What does the static check get on GitLab? | the number; a checked-out branch; a fetched commit range | a fetched commit range | It does not rely on unchecked GitLab support in the built-in skill and leaves the user's files alone.
- take-it-away: May review fetch a foreign merge request before the user's yes? | yes; no | yes | Review only reads the code. Validate still asks before it runs any of it.
- take-it-away: How does the data-model agent see files that are not checked out? | a throwaway checkout; file texts in its prompt | a throwaway checkout | The agent reviews only files it can open, and the static check gets real files to read too.
