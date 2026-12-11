# Brief for ui-reviewer

This is the template for the trial of the `ui-reviewer` agent in a scratch repo. Replace `<port>` with a free port before it is sent. The working folder is the scratch repo, which holds `mock-app/` and `.scratch/artifacts/`. Every name here is a mock and every link is a fake on example.com.

Check the finished page against the three artboards below, in this order. Test each interaction, apply the UI design principles checklist to the page, and report as your agent file says. Change no file.

## App

- Start command: `python -m http.server <port> --directory mock-app`
- Address: `http://127.0.0.1:<port>/index.html`
- Port: `<port>`

## Artboards

### 1. Mock about desktop

- Artifact: mock-pages
- Page: mock-settings
- Label: Mock about desktop
- File: `mock-match.dc.html`
- What changed: the "mock-about" card, first card on the page
- Saved copy: `.scratch/artifacts/mock-match.dc.html`
- Width: 1440 px

States, each reached by a query string on the address:

| State | How to reach it |
| --- | --- |
| installed | `?state=installed` |
| checkout | `?state=checkout` |
| unreadable | `?state=unreadable` |

Interactions:

- Hovering the value in the installed and unreadable states shows a tooltip.
- The value line is plain text: it is not clickable and takes no keyboard focus.

### 2. Mock about desktop, changed

- Artifact: mock-pages
- Page: mock-settings
- Label: Mock about desktop, changed
- File: `mock-differs.dc.html`
- What changed: the "mock-about" card, wording of the states
- Saved copy: `.scratch/artifacts/mock-differs.dc.html`
- Width: 1440 px

States: installed (`?state=installed`), checkout (`?state=checkout`) and unreadable (`?state=unreadable`).

Interactions:

- Hovering the value in each of the three states shows a tooltip.

### 3. Mock about phone

- Artifact: mock-pages
- Page: mock-settings
- Label: Mock about phone
- File: `mock-phone.dc.html`
- What changed: the same card, labels above values
- Link only, no saved copy: `https://example.com/mock-pages/project/mock-phone.dc.html`
- Width: 390 x 844

States: installed (`?state=installed`).

## Issue text

The issue says: "The artboards are the source of truth. Run the ui-reviewer agent on these artboards before calling the change done."
