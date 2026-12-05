# Study Space Gamification Content Sources

This file records the sources and review boundary for the English starter questions in migration `20261205120004_studyspace_scored_game_sessions.sql`.

| Game | Content type | Source / verification |
|---|---|---|
| Target 24 | Arithmetic puzzle | Original arithmetic puzzles; accepted expressions are checked against the supplied numbers and target |
| Mental Math Sprint | Arithmetic | Original calculations independently checked: 17 × 6 + 8 = 110; 23 × 4 − 12 = 80; 144 ÷ 12 + 19 = 31; 36 × 3 + 12 = 120; 81 ÷ 9 + 17 = 26 |
| Number Sequence Runner | Arithmetic sequence | Original arithmetic sequences: increasing even differences, doubling, and consecutive squares |
| Grid Match | Arithmetic operations | Original multiplication and division facts; each result independently calculated |
| The Rescue | Vocabulary | Oxford Learner's Dictionaries: https://www.oxfordlearnersdictionaries.com/definition/english/planet; https://www.oxfordlearnersdictionaries.com/definition/english/architect; https://www.oxfordlearnersdictionaries.com/definition/english/archaeologist; https://www.oxfordlearnersdictionaries.com/definition/english/ecosystem; https://www.oxfordlearnersdictionaries.com/definition/english/volcano |
| Word Snap | Vocabulary | Oxford Learner's Dictionaries: https://www.oxfordlearnersdictionaries.com/definition/english/rapid; https://www.oxfordlearnersdictionaries.com/definition/english/enormous; https://www.oxfordlearnersdictionaries.com/definition/english/assist; https://www.oxfordlearnersdictionaries.com/definition/english/accurate; https://www.oxfordlearnersdictionaries.com/definition/english/cautious |
| Context Clues | Vocabulary in context | Oxford Learner's Dictionaries: https://www.oxfordlearnersdictionaries.com/definition/english/famished; https://www.oxfordlearnersdictionaries.com/definition/english/fragile; https://www.oxfordlearnersdictionaries.com/definition/english/narrow; https://www.oxfordlearnersdictionaries.com/definition/english/drowsy; https://www.oxfordlearnersdictionaries.com/definition/english/generous |
| Spelling Bee | Spelling / definition | Oxford Learner's Dictionaries: https://www.oxfordlearnersdictionaries.com/definition/english/necessary; https://www.oxfordlearnersdictionaries.com/definition/english/laboratory; https://www.oxfordlearnersdictionaries.com/definition/english/improve; https://www.oxfordlearnersdictionaries.com/definition/english/environment; https://www.oxfordlearnersdictionaries.com/definition/english/temperature |
| Time Anchor | Time reading | Original clock-reading exercises covering 00, 15, 30, 45 and 55 minutes past the hour |
| Who Am I? | Biology / physics | OpenStax Biology 2e, photosynthesis and cells: https://openstax.org/books/biology-2e/pages/8-introduction; https://openstax.org/books/biology-2e/pages/4-introduction; OpenStax College Physics, friction: https://openstax.org/books/college-physics/pages/5-1-friction; OpenStax Chemistry 2e, changes of state: https://openstax.org/books/chemistry-2e/pages/10-3-phase-transitions; atoms and molecules: https://openstax.org/books/chemistry-2e/pages/2-1-early-ideas-in-atomic-theory |
| Memory Match | Memory / multiplication | Original memory sequence and matching exercises; all multiplication values independently calculated |
| Science Sorter | Chemistry | OpenStax Chemistry 2e, states of matter: https://openstax.org/books/chemistry-2e/pages/1-2-phases-and-classification-of-matter |

## Language and review rules

- The 60 seeded questions are general English skill-building rounds, not official ECESWA curriculum or examination content. The Student screen states this explicitly.
- Starter questions are English-only.
- No SiSwati vocabulary, translations or generated content are included in this seed.
- Questions requiring educator or curriculum review must be marked `needs_educator_review = true` and are excluded from game sessions by the server.
- Each question carries a minimum and maximum age band. The server derives the learner's age from the stored date of birth using the Africa/Mbabane date and selects only matching questions. The advanced archaeologist and friction prompts are restricted to learners aged 12 and above.
- The initial seed contains five English general-practice rounds per scored game. It is not a complete or curriculum-aligned question bank. Educator approval is required before any ECESWA syllabus-alignment claim or official SiSwati/curriculum-specific content is introduced.
- The two pass-and-play games, Digital Charades and Taboo Trivia, are catalogued as `local_only`; they do not receive server XP through this RPC.
