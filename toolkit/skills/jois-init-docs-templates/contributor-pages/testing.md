# Testing

This page explains how to run the tests of <project>, where they live and how they stay away from real data.

<!-- Guidance for the drafter, removed from the written page. State each command with the file it was found in, such as a manifest, a task runner file or a CI file. Mark prose-only claims "Assumed:". Never write a secret value, token, internal host name or email address. Code-format only paths that exist in the repo. Write a name with a slash that is not a repo path, such as a scoped package or a branch, without code format. Drop any section for which the codebase gave no evidence. -->

## Test suites

<!-- Fill this section with one subsection per suite, found in the manifests, CI files and test configuration. Write each as a "### <suite name>" heading followed by a short paragraph that gives the command, the folder to run it from and why the suite exists, for example "### Unit tests", "Run npm test from the app folder (found in package.json). It covers the pure modules and needs no browser." Drop this section when no suite was found. -->

## Where the tests are

<!-- Fill this section with the test files grouped by area, taken from the tracked file list, one bullet per group with its folder and what it covers, or one sentence when there are fewer than three groups. Code-format only folders that exist. Drop this section when no test files were found. -->

## Test data and isolation

<!-- Fill this section with the fixtures, sample data, temporary folders, mocks and settings that keep tests away from real user state, taken from test setup files and test configuration. Name an environment variable by its name only. Drop this section when no file shows such a mechanism. -->

## Checked by hand

<!-- Fill this section with what the README, the contributing notes or the CI files say a person must check by hand, such as a screen or a first publish, each labelled by its source. Drop this section when no file names a manual check. -->

## Checked and unchecked

<!-- Fill this section with what each fact was read from, and say that no command was run while drafting. List as Unchecked: that each command succeeds on a clean machine, unpinned versions and other operating systems. Add other limits the evidence showed. -->
