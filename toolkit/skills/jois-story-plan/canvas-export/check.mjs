// The check of the packed screens. A check is called with { dir, screens: [{ screen, path }] }, `dir` holding the packed files, and
// answers with one { path, result, problems, reason } per screen; `result` is "complete", "incomplete" or "not checked".

export const notChecked = async ({ screens }) =>
  screens.map(({ path }) => ({ path, result: 'not checked', reason: 'this version of the script does not open screens in a browser' }));
