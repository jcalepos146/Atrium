// Display-only pagination. Keep the reader's original paragraph indexes, never split a paragraph.
export function paginate(paras, target = 1450, maxParagraphs = 8) {
  const leaves = [];
  let current = [], length = 0;
  for (let i = 0; i < paras.length; i++) {
    const size = paras[i].length;
    if (current.length && (length + size > target || current.length >= maxParagraphs)) {
      leaves.push(current); current = []; length = 0;
    }
    current.push(i); length += size;
  }
  if (current.length) leaves.push(current);
  return leaves;
}

export function spreadFor(leaves, paragraphIndex, last = false) {
  const leaf = last ? leaves.length - 1 : leaves.findIndex(indices => indices.includes(paragraphIndex));
  return Math.max(0, Math.floor(Math.max(0, leaf) / 2) * 2);
}
