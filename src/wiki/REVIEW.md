# Review rules for the LLM wiki

Extra checks for changes under `src/wiki/`, on top of the root `REVIEW.md`. The full wiki rules are in `AGENTS.md` → "LLM wiki".

## Always flag

- A page about something other than making the website: audio or recording gear, camera or scanning technique, and other craft behind a post's subject.
- A code snippet that no longer matches the file it quotes, or names a file, function, class or setting that no longer exists. Quoted code is a copy with nothing linking it back.
- More than one `⚠` on a page (two only on a long page covering two separate systems), a `⚠` on something that fails loudly or is only a caveat, or any `⚠` in `index.md`.
- Front matter without `description` (one plain sentence) or `date` (ISO), an `updated` date on a page that hasn't been revised since its `date`, or an in-content `# Title` line.
- A term linked more than once on a page. Only the first mention is a link, except a "see X" pointing to another wiki page, which is always a link.
- A wikilink to something outside the vault, or a plain markdown link to a wiki page.
- A page about a person. People are cited with external links on the page that cites them.
- A page covering something inherited from Eleventy Excellent that doesn't say which part is EE stock behavior and which part is jedee's change.
- A new or renamed page missing from `index.md`, an `index.md` line that says more than what the page covers and why you'd open it, or a change with no entry in `_log.md`.
- A `_log.md` entry added anywhere but at the top under the intro, or not shaped `## [YYYY-MM-DD] <kind> | Title` with kind one of `ingest`, `enrich`, `query-filed`, `lint`, `fix`, `structure`.
- A figure caption over two sentences or about 200 characters, or a figure with words drawn into the picture.
- Marketing prose or first-person flourishes. Pages use a factual reporting voice.
- More than about 400 words without a heading, a paragraph over about 120 words, or a heading that repeats the bold opening of the paragraph under it.
- A post in `src/posts/` gaining a link into the wiki. Posts link into the wiki rarely, by choice.

## Never flag

- Older `_log.md` entries that use words or formats from before a rule changed.
- Finding-style page titles that haven't been renamed to concept titles yet. They are renamed when an ingest touches them.
