// A screen goes into git and into issues, so it must hold no link that leads into someone's claude.ai account.

// An address, not the bare name in a sentence: it has "//" before the host or a path after it.
const CLAUDE_ADDRESS = /\/\/(?:[\w-]+\.)*claude\.ai(?![\w-]|\.\w)|(?<![\w-])claude\.ai\/(?=[^\s"'<>)])/i;
const BLOB = /(?<![\w-])_blob\/([\w-](?:[\w.-]*[\w-])?)/g;
// The runtime's own code can name the _blob path, so only its addresses count.
const RUNTIME = /^_runtime\//;

const lineOf = (text, at) => text.slice(0, at).split('\n').length;

// What the file `name` holds that keeps it out of a pack, as sentences that never repeat the link itself. `held` tells whether the
// export holds a path.
export function privateLinks(name, bytes, held) {
  // latin1 keeps every byte as one character, so a binary file can be searched too. Scripts may escape the "/" of an address.
  const text = bytes.toString('latin1').replaceAll('\\/', '/');
  const found = [];
  const address = text.match(CLAUDE_ADDRESS);
  if (address) found.push(`${name} holds a claude.ai address on line ${lineOf(text, address.index)}`);
  if (RUNTIME.test(name)) return found;
  for (const blob of text.matchAll(BLOB)) {
    if (held(`_blob/${blob[1]}`)) continue;
    found.push(`${name} holds a /_blob/ reference on line ${lineOf(text, blob.index)} to a file the export does not hold`);
    break;
  }
  return found;
}
