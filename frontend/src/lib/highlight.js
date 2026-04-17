/**
 * Lightweight HTML syntax highlighter (no heavy deps).
 * Produces span.tag / attr / string / punct / comment markup.
 */
function escape(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function highlightHtml(code) {
  if (!code) return "";
  // Preserve attribute strings first, before tokenizing tags.
  const tokens = [];
  let out = "";
  // Strip <!-- comments -->
  code = code.replace(/<!--[\s\S]*?-->/g, (m) => {
    tokens.push(`<span class="comment">${escape(m)}</span>`);
    return `\u0000${tokens.length - 1}\u0000`;
  });
  // Tags
  code = code.replace(/<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g, (m, slash, name, rest) => {
    let attrPart = rest.replace(/([a-zA-Z-:@]+)(=)("[^"]*"|'[^']*')?/g, (mm, k, eq, v) => {
      const vv = v ? `<span class="string">${escape(v)}</span>` : "";
      const eqp = eq ? `<span class="punct">=</span>` : "";
      return `<span class="attr">${escape(k)}</span>${eqp}${vv}`;
    });
    tokens.push(
      `<span class="punct">&lt;${slash}</span><span class="tag">${escape(name)}</span>${attrPart}<span class="punct">&gt;</span>`
    );
    return `\u0000${tokens.length - 1}\u0000`;
  });
  // Escape remaining text
  out = escape(code).replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
  return out;
}

export function highlightCss(code) {
  if (!code) return "";
  let out = escape(code);
  out = out.replace(/\/\*[\s\S]*?\*\//g, (m) => `<span class="comment">${m}</span>`);
  out = out.replace(/([.#]?[a-zA-Z0-9_-]+)(\s*\{)/g, `<span class="tag">$1</span><span class="punct">$2</span>`);
  out = out.replace(/([a-zA-Z-]+)(\s*:)/g, `<span class="attr">$1</span><span class="punct">$2</span>`);
  out = out.replace(/(#[0-9a-fA-F]{3,8}|\b\d+(?:\.\d+)?(?:px|rem|em|%)?\b)/g, `<span class="string">$1</span>`);
  return out;
}
