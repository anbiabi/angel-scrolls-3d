/**
 * Canonical 66 books of the Bible in exact order (Genesis -> Revelation).
 * Each entry includes its 1-based canonical order, name, testament, and division.
 */
export const BIBLE_BOOKS = [
  // Old Testament (39)
  { order: 1, name: 'Genesis', testament: 'OT', division: 'Law' },
  { order: 2, name: 'Exodus', testament: 'OT', division: 'Law' },
  { order: 3, name: 'Leviticus', testament: 'OT', division: 'Law' },
  { order: 4, name: 'Numbers', testament: 'OT', division: 'Law' },
  { order: 5, name: 'Deuteronomy', testament: 'OT', division: 'Law' },

  { order: 6, name: 'Joshua', testament: 'OT', division: 'History' },
  { order: 7, name: 'Judges', testament: 'OT', division: 'History' },
  { order: 8, name: 'Ruth', testament: 'OT', division: 'History' },
  { order: 9, name: '1 Samuel', testament: 'OT', division: 'History' },
  { order: 10, name: '2 Samuel', testament: 'OT', division: 'History' },
  { order: 11, name: '1 Kings', testament: 'OT', division: 'History' },
  { order: 12, name: '2 Kings', testament: 'OT', division: 'History' },
  { order: 13, name: '1 Chronicles', testament: 'OT', division: 'History' },
  { order: 14, name: '2 Chronicles', testament: 'OT', division: 'History' },
  { order: 15, name: 'Ezra', testament: 'OT', division: 'History' },
  { order: 16, name: 'Nehemiah', testament: 'OT', division: 'History' },
  { order: 17, name: 'Esther', testament: 'OT', division: 'History' },

  { order: 18, name: 'Job', testament: 'OT', division: 'Poetry & Wisdom' },
  { order: 19, name: 'Psalms', testament: 'OT', division: 'Poetry & Wisdom' },
  { order: 20, name: 'Proverbs', testament: 'OT', division: 'Poetry & Wisdom' },
  { order: 21, name: 'Ecclesiastes', testament: 'OT', division: 'Poetry & Wisdom' },
  { order: 22, name: 'Song of Solomon', testament: 'OT', division: 'Poetry & Wisdom' },

  { order: 23, name: 'Isaiah', testament: 'OT', division: 'Major Prophets' },
  { order: 24, name: 'Jeremiah', testament: 'OT', division: 'Major Prophets' },
  { order: 25, name: 'Lamentations', testament: 'OT', division: 'Major Prophets' },
  { order: 26, name: 'Ezekiel', testament: 'OT', division: 'Major Prophets' },
  { order: 27, name: 'Daniel', testament: 'OT', division: 'Major Prophets' },

  { order: 28, name: 'Hosea', testament: 'OT', division: 'Minor Prophets' },
  { order: 29, name: 'Joel', testament: 'OT', division: 'Minor Prophets' },
  { order: 30, name: 'Amos', testament: 'OT', division: 'Minor Prophets' },
  { order: 31, name: 'Obadiah', testament: 'OT', division: 'Minor Prophets' },
  { order: 32, name: 'Jonah', testament: 'OT', division: 'Minor Prophets' },
  { order: 33, name: 'Micah', testament: 'OT', division: 'Minor Prophets' },
  { order: 34, name: 'Nahum', testament: 'OT', division: 'Minor Prophets' },
  { order: 35, name: 'Habakkuk', testament: 'OT', division: 'Minor Prophets' },
  { order: 36, name: 'Zephaniah', testament: 'OT', division: 'Minor Prophets' },
  { order: 37, name: 'Haggai', testament: 'OT', division: 'Minor Prophets' },
  { order: 38, name: 'Zechariah', testament: 'OT', division: 'Minor Prophets' },
  { order: 39, name: 'Malachi', testament: 'OT', division: 'Minor Prophets' },

  // New Testament (27)
  { order: 40, name: 'Matthew', testament: 'NT', division: 'Gospels' },
  { order: 41, name: 'Mark', testament: 'NT', division: 'Gospels' },
  { order: 42, name: 'Luke', testament: 'NT', division: 'Gospels' },
  { order: 43, name: 'John', testament: 'NT', division: 'Gospels' },

  { order: 44, name: 'Acts', testament: 'NT', division: 'Church History' },

  { order: 45, name: 'Romans', testament: 'NT', division: 'Pauline Epistles' },
  { order: 46, name: '1 Corinthians', testament: 'NT', division: 'Pauline Epistles' },
  { order: 47, name: '2 Corinthians', testament: 'NT', division: 'Pauline Epistles' },
  { order: 48, name: 'Galatians', testament: 'NT', division: 'Pauline Epistles' },
  { order: 49, name: 'Ephesians', testament: 'NT', division: 'Pauline Epistles' },
  { order: 50, name: 'Philippians', testament: 'NT', division: 'Pauline Epistles' },
  { order: 51, name: 'Colossians', testament: 'NT', division: 'Pauline Epistles' },
  { order: 52, name: '1 Thessalonians', testament: 'NT', division: 'Pauline Epistles' },
  { order: 53, name: '2 Thessalonians', testament: 'NT', division: 'Pauline Epistles' },
  { order: 54, name: '1 Timothy', testament: 'NT', division: 'Pauline Epistles' },
  { order: 55, name: '2 Timothy', testament: 'NT', division: 'Pauline Epistles' },
  { order: 56, name: 'Titus', testament: 'NT', division: 'Pauline Epistles' },
  { order: 57, name: 'Philemon', testament: 'NT', division: 'Pauline Epistles' },

  { order: 58, name: 'Hebrews', testament: 'NT', division: 'General Epistles' },
  { order: 59, name: 'James', testament: 'NT', division: 'General Epistles' },
  { order: 60, name: '1 Peter', testament: 'NT', division: 'General Epistles' },
  { order: 61, name: '2 Peter', testament: 'NT', division: 'General Epistles' },
  { order: 62, name: '1 John', testament: 'NT', division: 'General Epistles' },
  { order: 63, name: '2 John', testament: 'NT', division: 'General Epistles' },
  { order: 64, name: '3 John', testament: 'NT', division: 'General Epistles' },
  { order: 65, name: 'Jude', testament: 'NT', division: 'General Epistles' },

  { order: 66, name: 'Revelation', testament: 'NT', division: 'Prophecy' },
];

export const MILESTONE_REWARDS = {
  5: { label: 'Torah / Law Complete!', bonus: 250 },
  17: { label: 'History Books Complete!', bonus: 350 },
  22: { label: 'Wisdom & Poetry Complete!', bonus: 300 },
  39: { label: 'Old Testament Complete!', bonus: 750 },
  43: { label: 'The Four Gospels Complete!', bonus: 400 },
  57: { label: 'Pauline Epistles Complete!', bonus: 500 },
  66: { label: 'All 66 Books Gathered! Alpha & Omega!', bonus: 1500 },
};
