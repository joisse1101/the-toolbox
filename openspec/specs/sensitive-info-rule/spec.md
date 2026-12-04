# sensitive-info-rule Specification

## Purpose

Tells Claude what counts as sensitive in anything git tracks, which placeholders to use instead, and to rewrite before writing, so a repo that may become public holds no links to the user's work, real identities, organization brand or credentials.

## Requirements

### Requirement: Rule loads in every session
The toolkit SHALL provide a `jois-env-protect-sensitive` rule at `toolkit/rules/jois-env-protect-sensitive.md` with no `paths:` frontmatter and the same `metadata.version` and `metadata.last_updated` header as the other rules. It SHALL stay short, because it loads on every turn.

#### Scenario: Rule loads without touching a file
- **WHEN** a session writes a commit message or a PR description and touches no file
- **THEN** the rule SHALL already be loaded

#### Scenario: Docs check rejects a scoped rule
- **WHEN** the docs check runs and the rule has `paths:` frontmatter
- **THEN** it SHALL fail and name the file

### Requirement: Rule defines what is sensitive
The rule SHALL treat as sensitive, in anything git tracks (code, docs, tests, fixtures, commit messages and pull-request text), four kinds of information: links to the user's own work (artifact, canvas, internal, private-repository and ticket links), real identities (names of real people, email addresses, user names and machine paths that contain a user name), organization brand (company, product and client names, logos, and brand colors or assets tied to a real organization), and credentials (keys, tokens and connection strings).

#### Scenario: Artifact link in a doc
- **WHEN** Claude is about to write a real claude.ai artifact or canvas link into a tracked file
- **THEN** the rule SHALL tell it not to write the link

#### Scenario: Machine path in a doc
- **WHEN** Claude is about to write a path that starts with a user's home folder into a tracked file
- **THEN** the rule SHALL tell it to write a relative path or a generic placeholder path instead

#### Scenario: Public third-party brand
- **WHEN** a doc names a public product or library such as GitHub or a package
- **THEN** the rule SHALL allow the name, and SHALL still treat a logo or brand asset of any real organization as sensitive

### Requirement: Rule defines allowed placeholders
The rule SHALL allow only an approved set of placeholders: IDs and slugs that start with `mock`, the domain `example.com`, and a short fixed list of fake names that the rule itself names. It SHALL tell Claude to choose from that set and never to invent a name, because an invented name can match a real organization or person.

#### Scenario: Fixture needs an artifact link
- **WHEN** a test or sample needs an artifact link
- **THEN** the rule SHALL direct Claude to a link whose ID starts with `mock`

#### Scenario: Fixture needs a person's name
- **WHEN** a test or sample needs a person's name
- **THEN** the rule SHALL direct Claude to a name from the approved list

### Requirement: Rule tells Claude to rewrite, not just refuse
When Claude finds sensitive content in what it is about to write, the rule SHALL tell it to rewrite the content before writing: to use an approved placeholder, or to keep the real value in a git-ignored file and refer to it by name, as the design skill does with `designs.json`. It SHALL tell Claude to say what it replaced, and SHALL NOT tell Claude to stop and ask unless no placeholder or git-ignored file fits.

#### Scenario: Real value is needed at run time
- **WHEN** a tool needs a real artifact link to work
- **THEN** the rule SHALL direct Claude to store the link in a git-ignored file and write only the name into tracked files

#### Scenario: Rewrite is reported
- **WHEN** Claude replaced a sensitive value with a placeholder
- **THEN** its reply SHALL say which value kind it replaced and what it used, without repeating the sensitive value

### Requirement: Rule points to the hook and the term list
The rule SHALL say that a hook blocks the patterns and the private term list, and that the rule still applies where the hook cannot see, such as a name that is in no list. It SHALL NOT contain any entry of the private term list.

#### Scenario: Rule file is scanned
- **WHEN** the toolkit's own scan runs over the rule file
- **THEN** it SHALL find no entry of any user's private term list
