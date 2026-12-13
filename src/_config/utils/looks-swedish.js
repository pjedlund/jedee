// Marks Swedish activity titles with lang="sv" for screen readers: true only when Swedish is clearly there, since a wrong lang reads worse than none. A hand-tuned word list; add words here rather than a language library.
const SWEDISH =
  /[åäö]|orienter(?:ing|ingen)|träning|löpning|löpet|\blång\b|långdistans|\bmedel\b|medeldistans|medeln|\bnatt\b|nattorientering|nattcup|\bbana\b|\bbanor\b|\bkort\b|stigar|skog|mästerskap|premiär|rundan|träffen|månadens|vintercupen|\bmed\b|\boch\b|\bpå\b|\butan\b|\btill\b|\bdag\b|dagars|torsdag|måndag|morgonen|eftermiddagen|starten|hitta ut/i;

export const looksSwedish = title => typeof title === 'string' && SWEDISH.test(title);
