## MODIFIED Requirements

### Requirement: Docs standard page
The command SHALL offer a starter page `wiki/Writing-The-Docs.md`, written from the template folder, on every host, an unknown host included. The page SHALL state the page kinds, the two audience sections of `wiki/Home.md` (using and contributing), the readability rules, how a page uses `Glossary.md` when it exists, that `/jois-code:archive` adds the backlog lexicon's terms to `Glossary.md` and never changes an entry that exists, and how a page labels what is known, assumed and unchecked. The page title and the standard text SHALL sit between `jois-init:docs` markers, and a `## This project's conventions` section SHALL sit directly below the end marker with no markers. The command SHALL ask about the page on its own question and SHALL skip it when the checker was refused. The page SHALL pass the shipped checker in a project that has no `Glossary.md`.

#### Scenario: Fresh project
- **WHEN** the command runs in a project with no `wiki/` and the user agrees to the skeleton and the page
- **THEN** `wiki/Writing-The-Docs.md` SHALL exist, linked from the starter `Home.md` and `_Sidebar.md`, and the checker SHALL pass

#### Scenario: Re-run with an edited standard block
- **WHEN** the text between the page's markers differs from the template
- **THEN** the command SHALL show the diff and ask before replacing the block, as for any managed block

#### Scenario: Project conventions kept
- **WHEN** the page's `## This project's conventions` section holds text the project wrote
- **THEN** a re-run SHALL leave that section as it is and SHALL NOT compare it with the template

#### Scenario: Unknown host
- **WHEN** the host is not known and the question got no answer
- **THEN** the command SHALL still offer the page, because it does not depend on the host

#### Scenario: Checker refused
- **WHEN** the user refused the checker
- **THEN** the command SHALL skip the page and say why

#### Scenario: Glossary from the lexicon
- **WHEN** a person reads the page's Glossary section
- **THEN** it says that `/jois-code:archive` adds the lexicon terms a slice's stories use and never changes an entry that exists, so an entry may be edited by hand
