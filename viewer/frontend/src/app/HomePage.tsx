import { Link } from 'react-router';

export default function HomePage() {
  return (
    <main className="page">
      <h1>Toolbox</h1>
      <p className="muted">Local tools that keep their data as plain files on this computer.</p>
      <ul className="tool-list">
        <li>
          <Link to="/backlog">
            <div className="card">
              <strong>Backlog portal</strong>
              Write user stories with acceptance criteria and keep them as CSV backlogs, one folder per backlog, in <code>viewer/data/</code>.
            </div>
          </Link>
        </li>
        <li>
          <Link to="/docs-editor">
            <div className="card">
              <strong>Document editor</strong>
              Read rendered Markdown reports from a folder on this computer, comment on their text, hand the comments to Claude, fill their placeholders with values that stay in this browser and make Word or PDF files of them.
            </div>
          </Link>
        </li>
      </ul>
    </main>
  );
}
