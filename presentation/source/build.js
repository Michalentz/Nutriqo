// Pre-renders every <tex>…</tex> (inline) and <tex d>…</tex> (display) in src.html to inline SVG
// with MathJax, so the deck needs no math library at runtime.
// Usage: NODE_PATH=<dir with mathjax-full> node build.js
const fs = require("fs");
const path = require("path");
const { mathjax } = require("mathjax-full/js/mathjax.js");
const { TeX } = require("mathjax-full/js/input/tex.js");
const { SVG } = require("mathjax-full/js/output/svg.js");
const { liteAdaptor } = require("mathjax-full/js/adaptors/liteAdaptor.js");
const { RegisterHTMLHandler } = require("mathjax-full/js/handlers/html.js");
const { AllPackages } = require("mathjax-full/js/input/tex/AllPackages.js");

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const svg = new SVG({ fontCache: "local" });
const doc = mathjax.document("", { InputJax: new TeX({ packages: AllPackages }), OutputJax: svg });

const dir = __dirname;
let src = fs.readFileSync(path.join(dir, "src.html"), "utf8");
let n = 0;
src = src.replace(/<tex( d)?>([\s\S]*?)<\/tex>/g, (_, d, tex) => {
  n++;
  const node = doc.convert(tex.trim(), { display: !!d });
  return adaptor.outerHTML(node);
});
const css = adaptor.textContent(svg.styleSheet(doc));
src = src.replace("/*__MATHJAX_CSS__*/", css);
fs.writeFileSync(path.join(dir, "index.html"), src);   // artifact copy (host adds the html wrapper)
console.log(`rendered ${n} equations → index.html (${(src.length / 1024).toFixed(0)} KB)`);
// standalone copy for opening straight from disk (the artifact host adds this wrapper itself)
fs.writeFileSync(path.join(dir, "..", "nutriqo-deck.html"),
  `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n${src}\n</html>\n`);
