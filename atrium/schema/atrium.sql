-- Atrium unified catalog schema, version 1 (SQLite; portable to PostgreSQL).
--
-- A work is the intellectual creation (Augustine's Confessions). An expression is that work in one
-- language or translation (Pusey's English). An edition is one published form of an expression
-- (Oxford, 1838; Project Gutenberg #3296). An item is one concrete file or scan of an edition, with
-- its checksum. A passage is an addressable unit of a text, cited by a locator that the edition
-- defines (a Denzinger number, a verse, a chapter and paragraph, a page).
--
-- Every identifier is namespaced by the project that owns it: bc: (Bibliotheca Catholica), denz:
-- (Eodem Sensu / Denzinger), lect: (Lectionarium), fig: (Figueiredo Bible), quiz:, bossuet:, prdl:.
-- Atrium never renumbers another project's records; it maps them (legacy_id).
--
-- Interpretive rows (relation, membership, classification) carry their evidence and review status,
-- so a reader can tell a sourced fact from an editorial or machine suggestion.

PRAGMA foreign_keys = ON;

CREATE TABLE source (            -- a contributing repository or catalogue, at a revision
  id          TEXT PRIMARY KEY,  -- 'bc', 'denz', 'lect', 'fig', 'quiz', 'bossuet', 'prdl'
  name        TEXT NOT NULL,
  repository  TEXT NOT NULL,     -- https URL
  revision    TEXT,              -- git commit the snapshot was built from
  licence     TEXT NOT NULL,     -- licence of the metadata as published by that source
  read_at     TEXT NOT NULL      -- ISO date of the snapshot
);

CREATE TABLE person (
  id          TEXT PRIMARY KEY,  -- 'bc:person/augustine-of-hippo'
  source_id   TEXT NOT NULL REFERENCES source(id),
  name        TEXT NOT NULL,
  sort_name   TEXT,
  born        INTEGER,           -- year; negative for BC
  died        INTEGER,
  era         TEXT,              -- source vocabulary, kept as given
  tradition   TEXT,              -- self-description or historical affiliation, as the source states it
  summary     TEXT,
  doctor      INTEGER NOT NULL DEFAULT 0,
  wikidata    TEXT,
  same_as     TEXT REFERENCES person(id)   -- reconciliation: points at the preferred record
);
CREATE TABLE person_alias (person_id TEXT REFERENCES person(id), alias TEXT NOT NULL, PRIMARY KEY (person_id, alias));
CREATE TABLE person_link  (person_id TEXT REFERENCES person(id), kind TEXT NOT NULL, url TEXT NOT NULL, PRIMARY KEY (person_id, kind));

CREATE TABLE work (
  id            TEXT PRIMARY KEY,  -- 'bc:work/confessions', 'denz:doc/moyses-vir-dei', 'denz:work/bossuet-defense-1'
  source_id     TEXT NOT NULL REFERENCES source(id),
  title         TEXT NOT NULL,
  original_title TEXT,
  kind          TEXT NOT NULL,     -- treatise, conciliar-decree, papal-document, scripture, liturgy, commentary, assessment, collection
  authority     TEXT NOT NULL DEFAULT 'none',  -- magisterial | liturgical | scripture | none: what the text is, not its truth
  year          INTEGER,           -- of composition or first publication, as known
  original_language TEXT,
  category      TEXT,
  tradition     TEXT,
  description   TEXT,
  review_status TEXT              -- as the source states it
);
CREATE TABLE work_person (work_id TEXT REFERENCES work(id), person_id TEXT REFERENCES person(id), role TEXT NOT NULL DEFAULT 'author',
  PRIMARY KEY (work_id, person_id, role));

CREATE TABLE expression (        -- the work in one language or translation
  id          TEXT PRIMARY KEY,
  work_id     TEXT NOT NULL REFERENCES work(id),
  language    TEXT NOT NULL,
  translator  TEXT,              -- as credited; 'not named' when the file names no one
  machine     INTEGER            -- 1 when credited to a machine or AI model; NULL when unknown
);

CREATE TABLE edition (
  id            TEXT PRIMARY KEY,  -- 'bc:edition/pg-3296'
  expression_id TEXT NOT NULL REFERENCES expression(id),
  label         TEXT NOT NULL,
  imprint       TEXT,              -- place, publisher, year of the printing it represents
  year          INTEGER,
  source_url    TEXT NOT NULL,     -- https
  checked       TEXT,              -- ISO date the source checked it
  retired       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE rights (            -- one decision per edition; Atrium hosts nothing without one
  edition_id  TEXT PRIMARY KEY REFERENCES edition(id),
  basis       TEXT NOT NULL,     -- pd-date | pd-nonrenewal | open-licence | permission | link-only | unknown
  hosting     TEXT NOT NULL,     -- hosted | link
  statement   TEXT NOT NULL,     -- the notice as the source gives it
  evidence    TEXT,
  decided_by  TEXT NOT NULL      -- which project's rule decided it (the decision stays with that project)
);

CREATE TABLE item (              -- a concrete file or scan
  id          TEXT PRIMARY KEY,
  edition_id  TEXT NOT NULL REFERENCES edition(id),
  media       TEXT NOT NULL,     -- text/plain, application/json, application/pdf, image-scan, iiif
  url         TEXT NOT NULL,
  sha256      TEXT,
  bytes       INTEGER,
  ocr_quality TEXT               -- as measured by the source; never estimated here
);

CREATE TABLE passage (
  id          TEXT PRIMARY KEY,  -- 'denz:entry/1839', 'fig:verse/john.6.53'
  work_id     TEXT NOT NULL REFERENCES work(id),
  edition_id  TEXT REFERENCES edition(id),
  locator     TEXT NOT NULL,     -- the citation form the edition uses: 'DS 3074', 'John 6:53', 'Book IV, ch. 2', 'p. 270'
  title       TEXT,
  ord         INTEGER
);

CREATE TABLE collection (        -- the 26 intellectual collections A to Z, plus project collections
  id          TEXT PRIMARY KEY,  -- 'col:A' ... 'col:Z', 'app:denzinger'
  code        TEXT,
  title       TEXT NOT NULL,
  description TEXT
);
CREATE TABLE membership (
  collection_id TEXT REFERENCES collection(id),
  work_id       TEXT REFERENCES work(id),
  basis         TEXT NOT NULL,   -- source | rule | editorial
  rule          TEXT,            -- for basis 'rule': which rule placed it (see docs/SCHEMA.md)
  review        TEXT NOT NULL DEFAULT 'unreviewed',
  PRIMARY KEY (collection_id, work_id)
);

CREATE TABLE relation (          -- the knowledge graph
  id          INTEGER PRIMARY KEY,
  subject     TEXT NOT NULL,     -- any id above
  predicate   TEXT NOT NULL,     -- quotes, responds-to, criticizes, defends, develops, interprets, condemns-proposition,
                                 -- distinguishes, translates, influences, agrees-on, disputes, part-of, same-as
  object      TEXT NOT NULL,
  evidence    TEXT NOT NULL,     -- a passage id, an edition and page, or 'source-record'
  basis       TEXT NOT NULL,     -- source | editorial | machine
  review      TEXT NOT NULL DEFAULT 'unreviewed'
);

CREATE TABLE legacy_id (         -- old addresses that must keep working
  old_id      TEXT PRIMARY KEY,  -- e.g. Atrium prototype hash 'w-confessions'
  new_id      TEXT NOT NULL,
  context     TEXT NOT NULL      -- 'atrium-hash', 'bc-url', 'denz-url'
);

CREATE INDEX work_source ON work(source_id);
CREATE INDEX edition_expr ON edition(expression_id);
CREATE INDEX passage_work ON passage(work_id);
CREATE INDEX relation_subject ON relation(subject);
CREATE INDEX relation_object ON relation(object);
