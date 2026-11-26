/**
 * Turns ```mermaid code blocks into <pre class="mermaid"> elements, which a
 * small script on post pages renders as diagrams. Runs before code
 * highlighting so mermaid blocks aren't treated as code.
 */
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function walk(node, fn) {
  if (node.children) node.children.forEach((child, i) => walk(child, fn) || fn(child, i, node));
}

export default function remarkMermaid() {
  return (tree) => {
    walk(tree, (node, i, parent) => {
      if (node.type === 'code' && node.lang === 'mermaid') {
        parent.children[i] = {
          type: 'html',
          value: `<pre class="mermaid" data-source="${escape(node.value).replace(/"/g, '&quot;')}">${escape(node.value)}</pre>`,
        };
      }
    });
  };
}
