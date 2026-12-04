---
metadata:
  version: "1.0.0"
  last_updated: "2026-12-04"
---
# Keep sensitive information out of git

Applies to everything git tracks: code, docs, tests, fixtures, commit messages and pull-request
text. The repo may become public, so write as if everyone can read it.

## What is sensitive

- **Links to the user's work:** claude.ai artifact and canvas links, internal URLs, private repo or ticket links.
- **Real identities:** names of real people, email addresses, user names, and machine paths that contain a user name.
- **Organization brand:** company, product and client names, and logos, brand colors or assets tied to a real organization.
- **Credentials:** keys, tokens and connection strings.
- Names of public things are fine: a library, a package, GitHub. A logo or brand asset of any real organization is still sensitive.

## What to write instead

- Use only these placeholders: IDs and slugs that start with `mock`, the domain `example.com`, a generic path such as `C:\Users\<you>\`, and these fake names: alice, bob, carol, jdoe, jsmith, janedoe, johndoe, testuser.
- Pick from that set. Never invent a name: an invented name can match a real person or organization.
- When a tool needs the real value to work, keep it in a git-ignored file and write only its name into tracked files, as the design skill does with `designs.json`.

## When you find one

- Rewrite before you write. Do not stop and ask unless no placeholder or git-ignored file fits.
- Say in your reply which kind you replaced and what you used. Never repeat the sensitive value.

## The hook and the list

- A hook blocks built-in patterns (links, home paths, credential shapes) and the user's private term list, which `jois-protect` manages.
- The hook cannot see a name that is in no list, or a shell redirect. This rule still applies there.
