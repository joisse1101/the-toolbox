# Spec Delta

## ADDED Requirements

### Requirement: Pages open on one address
The server SHALL answer a request for a page on the host `127.0.0.1` with a redirect to the same path, query and port on `localhost`, so that what the browser keeps for the viewer is always found again. Requests for `/api/` routes and for built files SHALL be answered on either host.

#### Scenario: Page on 127.0.0.1
- **WHEN** the browser requests `http://127.0.0.1:3000/docs-editor?report=week.md`
- **THEN** it is sent to `http://localhost:3000/docs-editor?report=week.md`

#### Scenario: API on 127.0.0.1
- **WHEN** a request for `/api/docs` arrives on the host `127.0.0.1`
- **THEN** it is answered without a redirect

## MODIFIED Requirements

### Requirement: The server serves the app for every page address
For a GET or HEAD request on the host `localhost`, the server SHALL send `index.html` when the path is not under `/api/`, names no built file, and its last segment has no file extension. It SHALL answer 404 for an unknown `/api/` route and for a missing path whose last segment has a file extension.

#### Scenario: Reload on a tab address
- **WHEN** the browser requests `/backlog/graph`
- **THEN** the server answers 200 with `index.html`

#### Scenario: Missing asset
- **WHEN** the browser requests `/assets/missing.js`
- **THEN** the server answers 404

#### Scenario: Unknown API route
- **WHEN** the browser requests `/api/nothing`
- **THEN** the server answers 404 and does not send `index.html`
