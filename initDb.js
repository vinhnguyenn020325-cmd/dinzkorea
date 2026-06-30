const db = require("./database");

function init() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT,
      original_name TEXT,
      path TEXT,
      mimetype TEXT,
      size INTEGER,
      type TEXT, -- 'book' or 'topik'
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS vocabulary (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      korean TEXT,
      vietnamese TEXT,
      example TEXT,
      example_meaning TEXT,
      source_type TEXT DEFAULT 'manual', -- manual, dictionary, uploaded_file, topik
      source_file_id INTEGER,
      FOREIGN KEY(source_file_id) REFERENCES files(id)
    );

    CREATE TABLE IF NOT EXISTS grammar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pattern TEXT,
      meaning TEXT,
      example TEXT,
      source_type TEXT DEFAULT 'manual',
      source_file_id INTEGER,
      FOREIGN KEY(source_file_id) REFERENCES files(id)
    );

    CREATE TABLE IF NOT EXISTS topik_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_key TEXT,
      number INTEGER,
      question_text TEXT,
      passage_text TEXT,
      choice_a TEXT,
      choice_b TEXT,
      choice_c TEXT,
      choice_d TEXT,
      correct_answer TEXT,
      section TEXT,
      source_file_id INTEGER,
      raw_text TEXT,
      FOREIGN KEY(source_file_id) REFERENCES files(id)
    );

    CREATE TABLE IF NOT EXISTS flashcard_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER,
      item_type TEXT, -- 'vocab' or 'grammar'
      next_review DATETIME,
      level INTEGER DEFAULT 0,
      last_status TEXT
    );

    CREATE TABLE IF NOT EXISTS search_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      keyword TEXT,
      result_count INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS quiz_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      score INTEGER,
      total INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

module.exports = init;
