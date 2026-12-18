<!-- jois-init:docs begin -->
## Where the docs are

- The docs live in `wiki/` as nested pages. They are the source of truth.
- The GitLab wiki is a one-way copy. Never edit it; the next publish overwrites it.
- Publish by hand from the default branch after a merge with `python scripts/publish_wiki.py`.
- The pre-push hook runs `python scripts/check_docs.py` before each push.
- Read the page for your topic before you change the code it describes. Update it in the same change.
- Run `python scripts/check_docs.py` after any docs or path change.
- Add one row per audience folder and per folder directly under `contributing/` as `wiki/` grows.
<!-- jois-init:docs end -->

| If you work on | Read first |
| --- | --- |
| Anything (start here) | [Home](wiki/Home.md) |
