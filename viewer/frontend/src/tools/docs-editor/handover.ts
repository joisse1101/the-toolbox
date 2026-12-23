// The command the user pastes into Claude Code to hand over the open comments of a report. Pure.

export const handoverCommand = (report: string): string => `/jois-doc-comments ${report.replace(/\.md$/i, '')}`;
