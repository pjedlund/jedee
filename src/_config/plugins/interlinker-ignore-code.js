// Hides code from the interlinker's dead-link check, so a `[[example]]` in a fence isn't reported. It patches plugin internals loaded by file path: re-check on any interlinker upgrade (the guard below fails loudly). See the wiki "Link checking".

import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import path from 'node:path';

// Fences first, so the inline pass can't chew into one; an inline span stops at the line end, and replacements are spaces so neighboring text can't glue into a match.
export const stripCode = markdown =>
  markdown.replace(/(`{3,}|~{3,})[\s\S]*?\1/g, '\n').replace(/(`+)[^`\n]*?\1/g, ' ');

// The parsers read raw template source, so a templated href (`href="/tags/{{ tag | slugify }}/"`) would be reported dead; blank it and leave the rest of the tag.
export const stripTemplatedHrefs = markdown =>
  markdown.replace(/href="\/[^"]*\{[{%][^"]*"/g, 'href="#"');

const prepare = markdown => stripTemplatedHrefs(stripCode(markdown));

let patched = false;

// Both parsers scan the same raw markdown: WikilinkParser matches [[…]] and HTMLLinkParser href="/…", so a fenced HTML or Nunjucks example trips the second.
const PARSERS = ['wikilink-parser.js', 'html-link-parser.js'];

export default async function ignoreWikilinksInCode() {
  if (patched) return;

  const require = createRequire(import.meta.url);
  const src = path.join(path.dirname(require.resolve('@photogabble/eleventy-plugin-interlinker')), 'src');

  for (const file of PARSERS) {
    const parserPath = path.join(src, file);
    const {default: Parser} = await import(pathToFileURL(parserPath).href);

    if (typeof Parser?.prototype?.find !== 'function') {
      throw new Error(
        `interlinker-ignore-code: expected a find() method on the class in ${parserPath}. ` +
          `The interlinker's internals have moved — re-check this patch against the new version.`
      );
    }

    const find = Parser.prototype.find;
    Parser.prototype.find = function (document, ...rest) {
      return find.call(this, prepare(document), ...rest);
    };
  }

  patched = true;
}
