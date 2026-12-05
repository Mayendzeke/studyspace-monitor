# Study Space Gamification Content Sources

This file records the sources and review boundary for the English starter questions in migration `20261205003000_studyspace_scored_game_sessions.sql`.

| Game | Content type | Source / verification |
|---|---|---|
| Target 24 | Arithmetic puzzle | Original arithmetic puzzle; the accepted expression is checked against the supplied four numbers and equals 24 |
| Mental Math Sprint | Arithmetic | Original calculation: 17 × 6 + 8 = 110 |
| Number Sequence Runner | Arithmetic sequence | Original sequence with successive differences 4, 6, 8, 10, 12 |
| Grid Match | Multiplication | Original multiplication facts; each product independently calculated |
| The Rescue | Vocabulary | Oxford Learner's Dictionaries: https://www.oxfordlearnersdictionaries.com/definition/english/planet |
| Word Snap | Vocabulary | Oxford Learner's Dictionaries: https://www.oxfordlearnersdictionaries.com/definition/english/rapid |
| Context Clues | Vocabulary in context | Oxford Learner's Dictionaries: https://www.oxfordlearnersdictionaries.com/definition/english/famished |
| Spelling Bee | Spelling / definition | Oxford Learner's Dictionaries: https://www.oxfordlearnersdictionaries.com/definition/english/necessary |
| Time Anchor | Time reading | Original clock-reading exercise; minute hand at 9 means 45 minutes |
| Who Am I? | Biology | OpenStax Biology 2e, photosynthesis: https://openstax.org/books/biology-2e/pages/8-introduction |
| Memory Match | Memory / multiplication | Original matching exercise; values independently calculated |
| Science Sorter | Chemistry | OpenStax Chemistry 2e, states of matter: https://openstax.org/books/chemistry-2e/pages/1-2-phases-and-classification-of-matter |

## Language and review rules

- Starter questions are English-only.
- No SiSwati vocabulary, translations or generated content are included in this seed.
- Questions requiring educator or curriculum review must be marked `needs_educator_review = true` and are excluded from game sessions by the server.
- This starter bank currently contains one question per scored game. It is a backend proof of the server-issued challenge and answer-validation contract, not a complete question bank. Additional reviewed questions and game-specific play experiences remain outstanding.
- The two pass-and-play games, Digital Charades and Taboo Trivia, are catalogued as `local_only`; they do not receive server XP through this RPC.
