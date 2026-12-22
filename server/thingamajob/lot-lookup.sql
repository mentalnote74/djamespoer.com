-- Private derived index. Canonical claims remain authoritative.
CREATE TABLE IF NOT EXISTS thingamajob_lot_lookup_revision (
  workspace_id TEXT PRIMARY KEY,
  digest TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS thingamajob_lot_lookup_row (
  rowid INTEGER PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  truth_id TEXT NOT NULL,
  statement TEXT NOT NULL,
  UNIQUE (workspace_id, truth_id)
);

CREATE VIRTUAL TABLE IF NOT EXISTS thingamajob_lot_lookup_fts USING fts5(
  statement, content='thingamajob_lot_lookup_row', content_rowid='rowid', tokenize='porter unicode61'
);

CREATE TRIGGER IF NOT EXISTS thingamajob_lot_lookup_insert AFTER INSERT ON thingamajob_lot_lookup_row BEGIN
  INSERT INTO thingamajob_lot_lookup_fts(rowid, statement) VALUES (new.rowid, new.statement);
END;

CREATE TRIGGER IF NOT EXISTS thingamajob_lot_lookup_delete AFTER DELETE ON thingamajob_lot_lookup_row BEGIN
  INSERT INTO thingamajob_lot_lookup_fts(thingamajob_lot_lookup_fts, rowid, statement)
  VALUES ('delete', old.rowid, old.statement);
END;

CREATE TRIGGER IF NOT EXISTS thingamajob_lot_lookup_update AFTER UPDATE OF statement ON thingamajob_lot_lookup_row BEGIN
  INSERT INTO thingamajob_lot_lookup_fts(thingamajob_lot_lookup_fts, rowid, statement)
  VALUES ('delete', old.rowid, old.statement);
  INSERT INTO thingamajob_lot_lookup_fts(rowid, statement) VALUES (new.rowid, new.statement);
END;
