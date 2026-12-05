-- Study Space Phase 1: server-issued scored game sessions.
-- Client input never determines score or XP. The answer key remains in a
-- server-only table; only an authenticated learner-owned session can submit.
begin;

create table if not exists public.studyspace_game_catalog (
  game_key text primary key check (game_key ~ '^[a-z0-9_]{2,60}$'),
  title text not null check (char_length(btrim(title)) between 2 and 80),
  description text not null check (char_length(btrim(description)) between 2 and 240),
  game_mode text not null check (game_mode in ('scored', 'local_only')),
  content_language text not null default 'English',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.studyspace_game_questions (
  id uuid primary key default gen_random_uuid(),
  game_key text not null references public.studyspace_game_catalog(game_key) on delete cascade,
  challenge jsonb not null check (octet_length(challenge::text) <= 8192),
  answer_key jsonb not null check (octet_length(answer_key::text) <= 2048),
  max_points integer not null default 100 check (max_points between 1 and 100),
  content_language text not null default 'English',
  min_age integer not null default 9 check (min_age between 9 and 120),
  max_age integer not null default 120 check (max_age between min_age and 120),
  needs_educator_review boolean not null default false,
  source_reference text not null default 'Original arithmetic or language exercise',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists studyspace_game_questions_active_idx
  on public.studyspace_game_questions(game_key, is_active)
  where needs_educator_review = false;

create unique index if not exists studyspace_game_questions_content_unique
  on public.studyspace_game_questions(game_key, md5(challenge::text));

create table if not exists public.studyspace_game_sessions (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles(id) on delete cascade,
  game_key text not null references public.studyspace_game_catalog(game_key) on delete restrict,
  question_id uuid not null references public.studyspace_game_questions(id) on delete restrict,
  client_request_id uuid not null,
  status text not null default 'started' check (status in ('started', 'completed', 'expired')),
  letter_guesses text[] not null default '{}' check (cardinality(letter_guesses) <= 26),
  incorrect_guesses integer not null default 0 check (incorrect_guesses between 0 and 6),
  score integer not null default 0 check (score between 0 and 100),
  max_score integer not null default 100 check (max_score between 1 and 100),
  duration_seconds integer check (duration_seconds between 1 and 3600),
  xp_awarded integer not null default 0 check (xp_awarded between 0 and 10),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint studyspace_game_sessions_request_unique unique (learner_id, client_request_id)
);

create index if not exists studyspace_game_sessions_learner_created_idx
  on public.studyspace_game_sessions(learner_id, created_at desc);

alter table public.studyspace_game_catalog enable row level security;
alter table public.studyspace_game_questions enable row level security;
alter table public.studyspace_game_sessions enable row level security;
revoke all on public.studyspace_game_catalog from public, anon, authenticated;
revoke all on public.studyspace_game_questions from public, anon, authenticated;
revoke all on public.studyspace_game_sessions from public, anon, authenticated;

insert into public.studyspace_game_catalog (game_key, title, description, game_mode, content_language)
values
  ('target_24', 'Target 24', 'Use the four numbers and arithmetic operations to reach the target.', 'scored', 'English'),
  ('mental_math_sprint', 'Mental Math Sprint', 'Solve a short calculation accurately.', 'scored', 'English'),
  ('number_sequence_runner', 'Number Sequence Runner', 'Find the missing number in a pattern.', 'scored', 'English'),
  ('grid_match', 'Grid Match', 'Match each calculation to its correct result.', 'scored', 'English'),
  ('the_rescue', 'The Rescue', 'Reveal a hidden word by choosing letters carefully.', 'scored', 'English'),
  ('word_snap', 'Word Snap', 'Match a word with its closest meaning.', 'scored', 'English'),
  ('context_clues', 'Context Clues', 'Use a sentence to infer the meaning of a word.', 'scored', 'English'),
  ('spelling_bee', 'Spelling Bee', 'Spell the word that matches the clue.', 'scored', 'English'),
  ('time_anchor', 'Time Anchor', 'Read a clock and enter the correct time.', 'scored', 'English'),
  ('who_am_i', 'Who Am I?', 'Identify a concept from its clues.', 'scored', 'English'),
  ('memory_match', 'Memory Match', 'Remember the positions and match each pair.', 'scored', 'English'),
  ('science_sorter', 'Science Sorter', 'Sort examples into the correct science categories.', 'scored', 'English'),
  ('digital_charades', 'Digital Charades', 'Take turns acting out prompts on one shared device.', 'local_only', 'English'),
  ('taboo_trivia', 'Taboo Trivia', 'Describe a word without using its restricted clues.', 'local_only', 'English')
on conflict (game_key) do update
set title = excluded.title,
    description = excluded.description,
    game_mode = excluded.game_mode,
    content_language = excluded.content_language,
    updated_at = now();

-- Starter questions are English-only. Mathematics items are generated from
-- deterministic arithmetic; language/science references are documented in
-- docs/GAMIFICATION_CONTENT_SOURCES.md. SiSwati content is not seeded here.
insert into public.studyspace_game_questions
  (game_key, challenge, answer_key, max_points, source_reference)
values
  ('target_24',
   '{"answer_type":"accepted_expression","target":24,"numbers":[3,3,8,8],"instruction":"Use each number exactly once and the operations +, −, × or ÷ to make 24."}'::jsonb,
   '["8/(3-(8/3))","8/(3-8/3)"]'::jsonb, 100, 'Original arithmetic puzzle; answer independently checked using the four supplied numbers'),
  ('mental_math_sprint',
   '{"answer_type":"number","prompt":"Calculate: 17 × 6 + 8","instruction":"Enter one number."}'::jsonb,
   '110'::jsonb, 100, 'Original arithmetic exercise; direct calculation'),
  ('number_sequence_runner',
   '{"answer_type":"number","sequence":[2,6,12,20,30,null],"prompt":"Find the missing number. The differences increase by 2 each time."}'::jsonb,
   '42'::jsonb, 100, 'Original arithmetic sequence; differences are 4, 6, 8, 10, 12'),
  ('grid_match',
   '{"answer_type":"mapping","left":["2 × 3","4 × 5","6 × 7"],"right":["42","6","20"],"instruction":"Match each calculation to its result using the result labels."}'::jsonb,
   '{"2 × 3":"6","4 × 5":"20","6 × 7":"42"}'::jsonb, 100, 'Original multiplication exercise; direct calculation'),
  ('the_rescue',
   '{"answer_type":"letter_guess","hint":"A large natural object that travels around a star; Earth is one.","word_length":6,"instruction":"Enter the hidden word."}'::jsonb,
   '"planet"'::jsonb, 100, 'Oxford Learner''s Dictionaries, planet: https://www.oxfordlearnersdictionaries.com/definition/english/planet'),
  ('word_snap',
   '{"answer_type":"choice","word":"rapid","options":["fragile","fast","silent","distant"],"instruction":"Choose the closest meaning of the word."}'::jsonb,
   '"fast"'::jsonb, 100, 'Oxford Learner''s Dictionaries, rapid: https://www.oxfordlearnersdictionaries.com/definition/english/rapid'),
  ('context_clues',
   '{"answer_type":"choice","sentence":"After the long walk, she was famished and ate two sandwiches.","word":"famished","options":["very hungry","very tired","very excited","very cold"],"instruction":"Use the sentence to infer the meaning of the highlighted word."}'::jsonb,
   '"very hungry"'::jsonb, 100, 'Oxford Learner''s Dictionaries, famished: https://www.oxfordlearnersdictionaries.com/definition/english/famished'),
  ('spelling_bee',
   '{"answer_type":"text","clue":"The correct spelling of the word meaning required or essential.","instruction":"Type the word correctly."}'::jsonb,
   '"necessary"'::jsonb, 100, 'Oxford Learner''s Dictionaries, necessary: https://www.oxfordlearnersdictionaries.com/definition/english/necessary'),
  ('time_anchor',
   '{"answer_type":"time","hour_hand":3,"minute_hand":9,"prompt":"The minute hand points to 9 and the hour hand is between 3 and 4. Enter the digital time."}'::jsonb,
   '"03:45"'::jsonb, 100, 'Original time-reading exercise; minute hand at 9 represents 45 minutes'),
  ('who_am_i',
   '{"answer_type":"text","clues":["I am a process in green plants.","I use light energy.","I help plants make glucose from carbon dioxide and water."],"instruction":"Name the process."}'::jsonb,
   '"photosynthesis"'::jsonb, 100, 'OpenStax Biology 2e, Photosynthesis: https://openstax.org/books/biology-2e/pages/8-introduction'),
  ('memory_match',
   '{"answer_type":"mapping","cards":["A","B","C"],"categories":["6","20","42"],"instruction":"Memorise the three number cards, then match each letter to its number."}'::jsonb,
   '{"A":"6","B":"20","C":"42"}'::jsonb, 100, 'Original memory and multiplication exercise; direct calculation'),
  ('science_sorter',
   '{"answer_type":"mapping","items":["ice","water","steam"],"categories":["solid","liquid","gas"],"instruction":"Sort each example into its state of matter."}'::jsonb,
   '{"ice":"solid","water":"liquid","steam":"gas"}'::jsonb, 100, 'OpenStax Chemistry 2e, States of Matter: https://openstax.org/books/chemistry-2e/pages/1-2-phases-and-classification-of-matter')
on conflict do nothing;


-- Additional English starter rounds provide rotation beyond the initial examples.
insert into public.studyspace_game_questions
  (game_key, challenge, answer_key, max_points, source_reference)
values
  ('target_24',
   '{"answer_type":"accepted_expression","target":24,"numbers":[1,2,3,4],"instruction":"Use each number exactly once and the operations +, −, × or ÷ to make 24."}'::jsonb,
   '["(1+3)*(2+4)","((1*2)*(3*4))","((3*4)/(1/2))","(4*(3+(1+2)))"]'::jsonb, 100, 'Original arithmetic puzzle; (1 + 3) × (2 + 4) = 24'),
  ('target_24',
   '{"answer_type":"accepted_expression","target":24,"numbers":[2,3,4,6],"instruction":"Use each number exactly once and the operations +, −, × or ÷ to make 24."}'::jsonb,
   '["6/(3-2)*4","((2+4)+(3*6))","((3-2)*(4*6))","((4*6)/(3-2))","(6+(3*(2+4)))"]'::jsonb, 100, 'Original arithmetic puzzle; answer independently verified'),
  ('mental_math_sprint',
   '{"answer_type":"number","prompt":"Calculate: 23 × 4 − 12","instruction":"Enter one number."}'::jsonb,
   '80'::jsonb, 100, 'Original arithmetic exercise; direct calculation'),
  ('mental_math_sprint',
   '{"answer_type":"number","prompt":"Calculate: 144 ÷ 12 + 19","instruction":"Enter one number."}'::jsonb,
   '31'::jsonb, 100, 'Original arithmetic exercise; direct calculation'),
  ('number_sequence_runner',
   '{"answer_type":"number","sequence":[5,10,20,40,null],"prompt":"Find the next number. Each term is multiplied by 2."}'::jsonb,
   '80'::jsonb, 100, 'Original arithmetic sequence; geometric progression with common ratio 2'),
  ('number_sequence_runner',
   '{"answer_type":"number","sequence":[1,4,9,16,null],"prompt":"Find the next square number."}'::jsonb,
   '25'::jsonb, 100, 'Original arithmetic sequence; consecutive square numbers'),
  ('grid_match',
   '{"answer_type":"mapping","left":["3 × 4","5 × 6","7 × 8"],"right":["56","12","30"],"instruction":"Match each calculation to its result."}'::jsonb,
   '{"3 × 4":"12","5 × 6":"30","7 × 8":"56"}'::jsonb, 100, 'Original multiplication exercise; direct calculation'),
  ('grid_match',
   '{"answer_type":"mapping","left":["9 × 3","8 × 7","6 × 6"],"right":["36","27","56"],"instruction":"Match each calculation to its result."}'::jsonb,
   '{"9 × 3":"27","8 × 7":"56","6 × 6":"36"}'::jsonb, 100, 'Original multiplication exercise; direct calculation'),
  ('the_rescue',
   '{"answer_type":"letter_guess","hint":"A person who designs buildings.","word_length":9,"instruction":"Use the clue and select the letters to reveal the word."}'::jsonb,
   '"architect"'::jsonb, 100, 'Oxford Learner''s Dictionaries, architect: https://www.oxfordlearnersdictionaries.com/definition/english/architect'),
  ('the_rescue',
   '{"answer_type":"letter_guess","hint":"A person who studies the past through objects and sites.","word_length":13,"instruction":"Use the clue and select the letters to reveal the word."}'::jsonb,
   '"archaeologist"'::jsonb, 100, 'Oxford Learner''s Dictionaries, archaeologist: https://www.oxfordlearnersdictionaries.com/definition/english/archaeologist'),
  ('word_snap',
   '{"answer_type":"choice","word":"enormous","options":["tiny","huge","ordinary","narrow"],"instruction":"Choose the closest meaning of the word."}'::jsonb,
   '"huge"'::jsonb, 100, 'Oxford Learner''s Dictionaries, enormous: https://www.oxfordlearnersdictionaries.com/definition/english/enormous'),
  ('word_snap',
   '{"answer_type":"choice","word":"assist","options":["ignore","help","delay","refuse"],"instruction":"Choose the closest meaning of the word."}'::jsonb,
   '"help"'::jsonb, 100, 'Oxford Learner''s Dictionaries, assist: https://www.oxfordlearnersdictionaries.com/definition/english/assist'),
  ('context_clues',
   '{"answer_type":"choice","sentence":"The glass vase was fragile, so he carried it with great care.","word":"fragile","options":["easily broken","very heavy","colourful","expensive"],"instruction":"Use the sentence to infer the meaning of the highlighted word."}'::jsonb,
   '"easily broken"'::jsonb, 100, 'Oxford Learner''s Dictionaries, fragile: https://www.oxfordlearnersdictionaries.com/definition/english/fragile'),
  ('context_clues',
   '{"answer_type":"choice","sentence":"The path was narrow, so only one person could walk along it at a time.","word":"narrow","options":["not wide","very long","well lit","rough"],"instruction":"Use the sentence to infer the meaning of the highlighted word."}'::jsonb,
   '"not wide"'::jsonb, 100, 'Oxford Learner''s Dictionaries, narrow: https://www.oxfordlearnersdictionaries.com/definition/english/narrow'),
  ('spelling_bee',
   '{"answer_type":"text","clue":"Spell the word meaning a place where scientific experiments are carried out.","instruction":"Type the word correctly."}'::jsonb,
   '"laboratory"'::jsonb, 100, 'Oxford Learner''s Dictionaries, laboratory: https://www.oxfordlearnersdictionaries.com/definition/english/laboratory'),
  ('spelling_bee',
   '{"answer_type":"text","clue":"Spell the word meaning to make something better.","instruction":"Type the word correctly."}'::jsonb,
   '"improve"'::jsonb, 100, 'Oxford Learner''s Dictionaries, improve: https://www.oxfordlearnersdictionaries.com/definition/english/improve'),
  ('time_anchor',
   '{"answer_type":"time","hour_hand":7,"minute_hand":3,"prompt":"The minute hand points to 3 and the hour hand is just past 7. Enter the digital time."}'::jsonb,
   '"07:15"'::jsonb, 100, 'Original clock-reading exercise; minute hand at 3 represents 15 minutes'),
  ('time_anchor',
   '{"answer_type":"time","hour_hand":10,"minute_hand":6,"prompt":"The minute hand points to 6 and the hour hand is halfway between 10 and 11. Enter the digital time."}'::jsonb,
   '"10:30"'::jsonb, 100, 'Original clock-reading exercise; minute hand at 6 represents 30 minutes'),
  ('who_am_i',
   '{"answer_type":"text","clues":["I am the basic unit of life.","I contain structures that carry out life processes.","Many living things are made of one or more of me."],"instruction":"Name the structure."}'::jsonb,
   '"cell"'::jsonb, 100, 'OpenStax Biology 2e, The Cell: https://openstax.org/books/biology-2e/pages/4-introduction'),
  ('who_am_i',
   '{"answer_type":"text","clues":["I am the force that opposes motion between surfaces in contact.","I can make moving objects slow down.","I can produce heat."],"instruction":"Name the force."}'::jsonb,
   '"friction"'::jsonb, 100, 'OpenStax College Physics, Friction: https://openstax.org/books/college-physics/pages/5-1-friction'),
  ('memory_match',
   '{"answer_type":"mapping","cards":["A","B","C"],"categories":["15","24","35"],"instruction":"Memorise the three number cards, then match each letter to its number."}'::jsonb,
   '{"A":"15","B":"24","C":"35"}'::jsonb, 100, 'Original memory and multiplication exercise; products independently calculated'),
  ('memory_match',
   '{"answer_type":"mapping","cards":["A","B","C"],"categories":["18","32","45"],"instruction":"Memorise the three number cards, then match each letter to its number."}'::jsonb,
   '{"A":"18","B":"32","C":"45"}'::jsonb, 100, 'Original memory and multiplication exercise; products independently calculated'),
  ('science_sorter',
   '{"answer_type":"mapping","items":["oxygen","milk","iron"],"categories":["gas","liquid","solid"],"instruction":"Sort each example into its state of matter."}'::jsonb,
   '{"oxygen":"gas","milk":"liquid","iron":"solid"}'::jsonb, 100, 'OpenStax Chemistry 2e, States of Matter: https://openstax.org/books/chemistry-2e/pages/1-2-phases-and-classification-of-matter'),
  ('science_sorter',
   '{"answer_type":"mapping","items":["carbon dioxide","honey","copper"],"categories":["solid","gas","liquid"],"instruction":"Sort each example into its state of matter."}'::jsonb,
   '{"carbon dioxide":"gas","honey":"liquid","copper":"solid"}'::jsonb, 100, 'OpenStax Chemistry 2e, States of Matter: https://openstax.org/books/chemistry-2e/pages/1-2-phases-and-classification-of-matter')
on conflict do nothing;


-- Additional varied rounds reduce repetition during normal weekly use.
insert into public.studyspace_game_questions
  (game_key, challenge, answer_key, max_points, source_reference)
values
  ('target_24',
   '{"answer_type":"accepted_expression","target":24,"numbers":[3,4,6,8],"instruction":"Use each number exactly once and the operations +, −, × or ÷ to make 24."}'::jsonb,
   '["(3*4)*(8-6)","((4+8)*(6/3))","((6/3)*(4+8))","(4*(8-(6/3)))"]'::jsonb, 100, 'Original arithmetic puzzle; (3 × 4) × (8 − 6) = 24'),
  ('target_24',
   '{"answer_type":"accepted_expression","target":24,"numbers":[2,4,6,8],"instruction":"Use each number exactly once and the operations +, −, × or ÷ to make 24."}'::jsonb,
   '["(6*8)/(4-2)","((2/4)*(6*8))","((6*8)/(4/2))","(6*(8/(4-2)))"]'::jsonb, 100, 'Original arithmetic puzzle; (6 × 8) ÷ (4 − 2) = 24'),
  ('mental_math_sprint',
   '{"answer_type":"number","prompt":"Calculate: 36 × 3 + 12","instruction":"Enter one number."}'::jsonb,
   '120'::jsonb, 100, 'Original arithmetic exercise; direct calculation'),
  ('mental_math_sprint',
   '{"answer_type":"number","prompt":"Calculate: 81 ÷ 9 + 17","instruction":"Enter one number."}'::jsonb,
   '26'::jsonb, 100, 'Original arithmetic exercise; direct calculation'),
  ('number_sequence_runner',
   '{"answer_type":"number","sequence":[3,6,12,24,null],"prompt":"Find the next number. Each term is multiplied by 2."}'::jsonb,
   '48'::jsonb, 100, 'Original arithmetic sequence; geometric progression with common ratio 2'),
  ('number_sequence_runner',
   '{"answer_type":"number","sequence":[4,9,16,25,null],"prompt":"Find the next square number."}'::jsonb,
   '36'::jsonb, 100, 'Original arithmetic sequence; consecutive square numbers'),
  ('grid_match',
   '{"answer_type":"mapping","left":["12 ÷ 3","9 × 5","8 × 8"],"right":["64","4","45"],"instruction":"Match each calculation to its result."}'::jsonb,
   '{"12 ÷ 3":"4","9 × 5":"45","8 × 8":"64"}'::jsonb, 100, 'Original arithmetic facts; each result independently calculated'),
  ('grid_match',
   '{"answer_type":"mapping","left":["72 ÷ 8","11 × 4","13 × 3"],"right":["39","9","44"],"instruction":"Match each calculation to its result."}'::jsonb,
   '{"72 ÷ 8":"9","11 × 4":"44","13 × 3":"39"}'::jsonb, 100, 'Original arithmetic facts; each result independently calculated'),
  ('the_rescue',
   '{"answer_type":"letter_guess","hint":"A system formed by living organisms interacting with their physical environment.","word_length":9,"instruction":"Use the clue and select the letters to reveal the word."}'::jsonb,
   '"ecosystem"'::jsonb, 100, 'Oxford Learner''s Dictionaries, ecosystem: https://www.oxfordlearnersdictionaries.com/definition/english/ecosystem'),
  ('the_rescue',
   '{"answer_type":"letter_guess","hint":"An opening in the Earth''s crust through which lava, ash and gases may escape.","word_length":7,"instruction":"Use the clue and select the letters to reveal the word."}'::jsonb,
   '"volcano"'::jsonb, 100, 'Oxford Learner''s Dictionaries, volcano: https://www.oxfordlearnersdictionaries.com/definition/english/volcano'),
  ('word_snap',
   '{"answer_type":"choice","word":"accurate","options":["correct","careless","unclear","distant"],"instruction":"Choose the closest meaning of the word."}'::jsonb,
   '"correct"'::jsonb, 100, 'Oxford Learner''s Dictionaries, accurate: https://www.oxfordlearnersdictionaries.com/definition/english/accurate'),
  ('word_snap',
   '{"answer_type":"choice","word":"cautious","options":["careful","reckless","angry","quick"],"instruction":"Choose the closest meaning of the word."}'::jsonb,
   '"careful"'::jsonb, 100, 'Oxford Learner''s Dictionaries, cautious: https://www.oxfordlearnersdictionaries.com/definition/english/cautious'),
  ('context_clues',
   '{"answer_type":"choice","sentence":"The warm room made him drowsy, and he struggled to keep his eyes open.","word":"drowsy","options":["sleepy","hungry","confused","excited"],"instruction":"Use the sentence to infer the meaning of the highlighted word."}'::jsonb,
   '"sleepy"'::jsonb, 100, 'Oxford Learner''s Dictionaries, drowsy: https://www.oxfordlearnersdictionaries.com/definition/english/drowsy'),
  ('context_clues',
   '{"answer_type":"choice","sentence":"The generous neighbour shared food with families who needed help.","word":"generous","options":["willing to give","unwilling to share","very quiet","easily upset"],"instruction":"Use the sentence to infer the meaning of the highlighted word."}'::jsonb,
   '"willing to give"'::jsonb, 100, 'Oxford Learner''s Dictionaries, generous: https://www.oxfordlearnersdictionaries.com/definition/english/generous'),
  ('spelling_bee',
   '{"answer_type":"text","clue":"Spell the word describing the natural world around us, including air, water and land.","instruction":"Type the word correctly."}'::jsonb,
   '"environment"'::jsonb, 100, 'Oxford Learner''s Dictionaries, environment: https://www.oxfordlearnersdictionaries.com/definition/english/environment'),
  ('spelling_bee',
   '{"answer_type":"text","clue":"Spell the word describing how hot or cold something is.","instruction":"Type the word correctly."}'::jsonb,
   '"temperature"'::jsonb, 100, 'Oxford Learner''s Dictionaries, temperature: https://www.oxfordlearnersdictionaries.com/definition/english/temperature'),
  ('time_anchor',
   '{"answer_type":"time","hour_hand":2,"minute_hand":0,"prompt":"The minute hand points to 12 and the hour hand points to 2. Enter the digital time."}'::jsonb,
   '"02:00"'::jsonb, 100, 'Original clock-reading exercise; minute hand at 12 represents 00 minutes'),
  ('time_anchor',
   '{"answer_type":"time","hour_hand":11,"minute_hand":11,"prompt":"The minute hand points to 11 and the hour hand is almost at 12. Enter the digital time."}'::jsonb,
   '"11:55"'::jsonb, 100, 'Original clock-reading exercise; minute hand at 11 represents 55 minutes'),
  ('who_am_i',
   '{"answer_type":"text","clues":["I describe the change of a liquid into a gas at its surface.","I can happen below the boiling point.","I am an important part of the water cycle."],"instruction":"Name the process."}'::jsonb,
   '"evaporation"'::jsonb, 100, 'OpenStax Chemistry 2e, Changes of State: https://openstax.org/books/chemistry-2e/pages/10-3-phase-transitions'),
  ('who_am_i',
   '{"answer_type":"text","clues":["I am made of two or more atoms chemically bonded together.","Water is an example of me.","I am a basic unit of many substances."],"instruction":"Name the particle."}'::jsonb,
   '"molecule"'::jsonb, 100, 'OpenStax Chemistry 2e, Atoms and Molecules: https://openstax.org/books/chemistry-2e/pages/2-1-early-ideas-in-atomic-theory'),
  ('memory_match',
   '{"answer_type":"mapping","cards":["A","B","C","D"],"categories":["12","18","28","36"],"instruction":"Memorise the four-number sequence, then match each letter to its number."}'::jsonb,
   '{"A":"12","B":"18","C":"28","D":"36"}'::jsonb, 100, 'Original memory and multiplication exercise; products independently calculated'),
  ('memory_match',
   '{"answer_type":"mapping","cards":["A","B","C","D"],"categories":["14","24","32","48"],"instruction":"Memorise the four-number sequence, then match each letter to its number."}'::jsonb,
   '{"A":"14","B":"24","C":"32","D":"48"}'::jsonb, 100, 'Original memory and multiplication exercise; products independently calculated'),
  ('science_sorter',
   '{"answer_type":"mapping","items":["wood","air","cooking oil"],"categories":["liquid","solid","gas"],"instruction":"Sort each example into its state of matter at room temperature."}'::jsonb,
   '{"wood":"solid","air":"gas","cooking oil":"liquid"}'::jsonb, 100, 'OpenStax Chemistry 2e, States of Matter: https://openstax.org/books/chemistry-2e/pages/1-2-phases-and-classification-of-matter'),
  ('science_sorter',
   '{"answer_type":"mapping","items":["nitrogen","fruit juice","salt"],"categories":["solid","gas","liquid"],"instruction":"Sort each example into its state of matter at room temperature."}'::jsonb,
   '{"nitrogen":"gas","fruit juice":"liquid","salt":"solid"}'::jsonb, 100, 'OpenStax Chemistry 2e, States of Matter: https://openstax.org/books/chemistry-2e/pages/1-2-phases-and-classification-of-matter')
on conflict do nothing;

-- Keep more advanced vocabulary prompts out of the youngest learner band.
update public.studyspace_game_questions
set min_age = 12, updated_at = now()
where game_key = 'the_rescue'
  and challenge ->> 'hint' = 'A person who studies the past through objects and sites';

update public.studyspace_game_questions
set min_age = 12, updated_at = now()
where game_key = 'who_am_i'
  and challenge -> 'clues' @> '["I am the force that opposes motion between surfaces in contact."]'::jsonb;

alter table public.student_xp_events drop constraint if exists student_xp_events_event_type_check;
alter table public.student_xp_events add constraint student_xp_events_event_type_check
  check (event_type = any (array[
    'profile_completed','assessment_completed','assessment_passed','study_session_completed',
    'flashcard_review','task_completed','referral_qualified','streak_milestone',
    'admin_adjustment','daily_login','game_completed'
  ]::text[]));

create or replace function public.get_studyspace_game_catalog()
returns table (game_key text, title text, description text, game_mode text, content_language text)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
begin
  if not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  return query
  select c.game_key, c.title, c.description, c.game_mode, c.content_language
  from public.studyspace_game_catalog c
  where c.is_active
  order by case when c.game_mode = 'scored' then 0 else 1 end, c.title;
end;
$function$;

revoke all on function public.get_studyspace_game_catalog() from public, anon;
grant execute on function public.get_studyspace_game_catalog() to authenticated;

create or replace function public.start_studyspace_game(
  p_game_key text,
  p_client_request_id uuid
)
returns table (session_id uuid, game_key text, challenge jsonb, expires_at timestamptz)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
  v_session_id uuid;
  v_question_id uuid;
  v_challenge jsonb;
  v_expires_at timestamptz;
  v_existing_game_key text;
  v_max_points integer;
  v_learner_age integer := 9;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_game_key is null or p_client_request_id is null then
    raise exception 'A valid game and request identifier are required';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('game_start', 20, 60);

  select s.id, s.game_key, q.id, q.challenge, s.expires_at
    into v_session_id, v_existing_game_key, v_question_id, v_challenge, v_expires_at
  from public.studyspace_game_sessions s
  join public.studyspace_game_questions q on q.id = s.question_id
  where s.learner_id = v_user and s.client_request_id = p_client_request_id;

  if found then
    if v_existing_game_key <> p_game_key then
      raise exception 'The request identifier is already assigned to another game';
    end if;
    return query select v_session_id, v_existing_game_key, v_challenge, v_expires_at;
    return;
  end if;

  select coalesce(extract(year from age(timezone('Africa/Mbabane', now())::date, p.date_of_birth))::integer, 9)
    into v_learner_age
  from public.profiles p
  where p.id = v_user and p.role = 'learner' and p.account_status = 'active';

  if not exists (
    select 1 from public.studyspace_game_catalog c
    where c.game_key = p_game_key and c.is_active and c.game_mode = 'scored'
  ) then
    raise exception 'This scored game is not available';
  end if;

  select q.id, q.challenge, q.max_points into v_question_id, v_challenge, v_max_points
  from public.studyspace_game_questions q
  where q.game_key = p_game_key
    and q.is_active
    and q.content_language = 'English'
    and v_learner_age between q.min_age and q.max_age
    and not q.needs_educator_review
  order by random()
  limit 1;

  if not found then
    raise exception 'No approved question is available for this game yet';
  end if;

  v_expires_at := clock_timestamp() + interval '7 days';
  insert into public.studyspace_game_sessions (
    learner_id, game_key, question_id, client_request_id, max_score, expires_at
  ) values (
    v_user, p_game_key, v_question_id, p_client_request_id, v_max_points, v_expires_at
  ) returning id into v_session_id;

  return query select v_session_id, p_game_key, v_challenge, v_expires_at;
end;
$function$;

revoke all on function public.start_studyspace_game(text, uuid) from public, anon;
grant execute on function public.start_studyspace_game(text, uuid) to authenticated;

create or replace function public.guess_studyspace_game_letter(
  p_session_id uuid,
  p_letter text
)
returns table (masked_word text, incorrect_guesses integer, remaining_attempts integer, is_solved boolean, is_failed boolean)
language plpgsql
security definer
set search_path = public, private, pg_catalog, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
  v_session public.studyspace_game_sessions%rowtype;
  v_answer_key jsonb;
  v_word text;
  v_guesses text[];
  v_wrong integer;
  v_pattern text;
  v_solved boolean;
  v_failed boolean;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_session_id is null or p_letter is null or p_letter !~ '^[a-zA-Z]
  p_session_id uuid,
  p_answer jsonb,
  p_duration_seconds integer
)
returns table (session_id uuid, score integer, max_score integer, xp_awarded integer, total_xp bigint, level integer)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
  v_session public.studyspace_game_sessions%rowtype;
  v_answer_key jsonb;
  v_correct boolean := false;
  v_xp_today integer := 0;
  v_award integer := 0;
  v_total_xp bigint := 0;
  v_level integer := 1;
  v_local_date date := timezone('Africa/Mbabane', now())::date;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_session_id is null or p_answer is null
     or octet_length(p_answer::text) > 4096
     or p_duration_seconds is null or p_duration_seconds not between 1 and 3600 then
    raise exception 'The game answer or duration is invalid';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('game_submit', 20, 60);

  select s, q.answer_key
    into v_session, v_answer_key
  from public.studyspace_game_sessions s
  join public.studyspace_game_questions q on q.id = s.question_id
  where s.id = p_session_id and s.learner_id = v_user
  for update of s;

  if not found then
    raise exception 'This game session is not available';
  end if;

  if v_session.status = 'completed' then
    select greatest(0, coalesce(sum(e.points), 0))::bigint into v_total_xp
    from public.student_xp_events e where e.learner_id = v_user;
    v_level := floor(sqrt(v_total_xp::numeric / 100))::integer + 1;
    return query select v_session.id, v_session.score, v_session.max_score,
      v_session.xp_awarded, v_total_xp, v_level;
    return;
  end if;

  if v_session.status <> 'started' or v_session.expires_at <= clock_timestamp() then
    raise exception 'This game session has expired. Start a new round';
  end if;

  if v_session.game_key = 'the_rescue' and exists (
    select 1
    from regexp_split_to_table(lower(v_answer_key #>> '{}'), '') as letters(letter)
    where letters.letter <> ''
      and not (letters.letter = any(v_session.letter_guesses))
  ) then
    raise exception 'Finish the letter challenge before submitting';
  end if;

  v_correct := case
    when jsonb_typeof(v_answer_key) = 'array' then v_answer_key @> jsonb_build_array(p_answer)
    when jsonb_typeof(v_answer_key) = 'string' and jsonb_typeof(p_answer) = 'string'
      then lower(btrim(v_answer_key #>> '{}')) = lower(btrim(p_answer #>> '{}'))
    else v_answer_key = p_answer
  end;

  update public.studyspace_game_sessions
  set status = 'completed',
      score = case when v_correct then greatest(0, v_session.max_score - (v_session.incorrect_guesses * 10)) else 0 end,
      duration_seconds = p_duration_seconds,
      submitted_at = clock_timestamp(),
      updated_at = clock_timestamp()
  where id = v_session.id;

  if v_correct then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(v_user::text || ':game-xp:' || v_local_date::text, 0)
    );
    select coalesce(sum(e.points), 0)::integer into v_xp_today
    from public.student_xp_events e
    where e.learner_id = v_user
      and e.event_type = 'game_completed'
      and e.metadata ->> 'activity_date' = v_local_date::text;

    if v_xp_today < 100 then
      v_award := least(10, 100 - v_xp_today);
      insert into public.student_xp_events (
        learner_id, event_key, event_type, points, metadata
      ) values (
        v_user,
        'game-session:' || v_session.id::text,
        'game_completed',
        v_award,
        jsonb_build_object(
          'game_key', v_session.game_key,
          'session_id', v_session.id,
          'score', greatest(0, v_session.max_score - (v_session.incorrect_guesses * 10)),
          'activity_date', v_local_date
        )
      )
      on conflict (learner_id, event_key) do nothing;
    end if;
  end if;

  perform private.record_studyspace_daily_activity(v_user, v_local_date, 0, 0, 0, 0);
  perform private.evaluate_studyspace_badges(v_user);

  update public.studyspace_game_sessions
  set xp_awarded = v_award, updated_at = clock_timestamp()
  where id = v_session.id;

  insert into public.audit_events (actor_id, event_type, target_type, target_id, details)
  values (v_user, 'learner_game_completed', 'studyspace_game_session', v_session.id::text,
    jsonb_build_object('game_key', v_session.game_key, 'score', case when v_correct then v_session.max_score else 0 end, 'xp_awarded', v_award));

  select greatest(0, coalesce(sum(e.points), 0))::bigint into v_total_xp
  from public.student_xp_events e where e.learner_id = v_user;
  v_level := floor(sqrt(v_total_xp::numeric / 100))::integer + 1;

  return query select v_session.id,
    case when v_correct then greatest(0, v_session.max_score - (v_session.incorrect_guesses * 10)) else 0 end,
    v_session.max_score, v_award, v_total_xp, v_level;
end;
$function$;

revoke all on function public.submit_studyspace_game(uuid, jsonb, integer) from public, anon;
grant execute on function public.submit_studyspace_game(uuid, jsonb, integer) to authenticated;

commit;

-- Rollback:
-- drop function if exists public.submit_studyspace_game(uuid, jsonb, integer);
-- drop function if exists public.start_studyspace_game(text, uuid);
-- drop function if exists public.get_studyspace_game_catalog();
-- drop table if exists public.studyspace_game_sessions;
-- drop table if exists public.studyspace_game_questions;
-- drop table if exists public.studyspace_game_catalog;
-- restore student_xp_events_event_type_check from the prior migration definition.
 then
    raise exception 'Choose one letter from A to Z';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('game_guess', 60, 60);

  select s, q.answer_key
    into v_session, v_answer_key
  from public.studyspace_game_sessions s
  join public.studyspace_game_questions q on q.id = s.question_id
  where s.id = p_session_id and s.learner_id = v_user and s.game_key = 'the_rescue'
  for update of s;

  if not found or v_session.status <> 'started' or v_session.expires_at <= clock_timestamp() then
    raise exception 'This word challenge is no longer active';
  end if;

  v_word := lower(v_answer_key #>> '{}');
  if v_word is null or v_word !~ '^[a-z]+
  p_session_id uuid,
  p_answer jsonb,
  p_duration_seconds integer
)
returns table (session_id uuid, score integer, max_score integer, xp_awarded integer, total_xp bigint, level integer)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
  v_session public.studyspace_game_sessions%rowtype;
  v_answer_key jsonb;
  v_correct boolean := false;
  v_xp_today integer := 0;
  v_award integer := 0;
  v_total_xp bigint := 0;
  v_level integer := 1;
  v_local_date date := timezone('Africa/Mbabane', now())::date;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_session_id is null or p_answer is null
     or octet_length(p_answer::text) > 4096
     or p_duration_seconds is null or p_duration_seconds not between 1 and 3600 then
    raise exception 'The game answer or duration is invalid';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('game_submit', 20, 60);

  select s, q.answer_key
    into v_session, v_answer_key
  from public.studyspace_game_sessions s
  join public.studyspace_game_questions q on q.id = s.question_id
  where s.id = p_session_id and s.learner_id = v_user
  for update of s;

  if not found then
    raise exception 'This game session is not available';
  end if;

  if v_session.status = 'completed' then
    select greatest(0, coalesce(sum(e.points), 0))::bigint into v_total_xp
    from public.student_xp_events e where e.learner_id = v_user;
    v_level := floor(sqrt(v_total_xp::numeric / 100))::integer + 1;
    return query select v_session.id, v_session.score, v_session.max_score,
      v_session.xp_awarded, v_total_xp, v_level;
    return;
  end if;

  if v_session.status <> 'started' or v_session.expires_at <= clock_timestamp() then
    raise exception 'This game session has expired. Start a new round';
  end if;

  v_correct := case
    when jsonb_typeof(v_answer_key) = 'array' then v_answer_key @> jsonb_build_array(p_answer)
    when jsonb_typeof(v_answer_key) = 'string' and jsonb_typeof(p_answer) = 'string'
      then lower(btrim(v_answer_key #>> '{}')) = lower(btrim(p_answer #>> '{}'))
    else v_answer_key = p_answer
  end;

  update public.studyspace_game_sessions
  set status = 'completed',
      score = case when v_correct then v_session.max_score else 0 end,
      duration_seconds = p_duration_seconds,
      submitted_at = clock_timestamp(),
      updated_at = clock_timestamp()
  where id = v_session.id;

  if v_correct then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(v_user::text || ':game-xp:' || v_local_date::text, 0)
    );
    select coalesce(sum(e.points), 0)::integer into v_xp_today
    from public.student_xp_events e
    where e.learner_id = v_user
      and e.event_type = 'game_completed'
      and e.metadata ->> 'activity_date' = v_local_date::text;

    if v_xp_today < 100 then
      v_award := least(10, 100 - v_xp_today);
      insert into public.student_xp_events (
        learner_id, event_key, event_type, points, metadata
      ) values (
        v_user,
        'game-session:' || v_session.id::text,
        'game_completed',
        v_award,
        jsonb_build_object(
          'game_key', v_session.game_key,
          'session_id', v_session.id,
          'score', v_session.max_score,
          'activity_date', v_local_date
        )
      )
      on conflict (learner_id, event_key) do nothing;
    end if;
  end if;

  perform private.record_studyspace_daily_activity(v_user, v_local_date, 0, 0, 0, 0);
  perform private.evaluate_studyspace_badges(v_user);

  update public.studyspace_game_sessions
  set xp_awarded = v_award, updated_at = clock_timestamp()
  where id = v_session.id;

  insert into public.audit_events (actor_id, event_type, target_type, target_id, details)
  values (v_user, 'learner_game_completed', 'studyspace_game_session', v_session.id::text,
    jsonb_build_object('game_key', v_session.game_key, 'score', case when v_correct then v_session.max_score else 0 end, 'xp_awarded', v_award));

  select greatest(0, coalesce(sum(e.points), 0))::bigint into v_total_xp
  from public.student_xp_events e where e.learner_id = v_user;
  v_level := floor(sqrt(v_total_xp::numeric / 100))::integer + 1;

  return query select v_session.id,
    case when v_correct then v_session.max_score else 0 end,
    v_session.max_score, v_award, v_total_xp, v_level;
end;
$function$;

revoke all on function public.submit_studyspace_game(uuid, jsonb, integer) from public, anon;
grant execute on function public.submit_studyspace_game(uuid, jsonb, integer) to authenticated;

commit;

-- Rollback:
-- drop function if exists public.submit_studyspace_game(uuid, jsonb, integer);
-- drop function if exists public.start_studyspace_game(text, uuid);
-- drop function if exists public.get_studyspace_game_catalog();
-- drop table if exists public.studyspace_game_sessions;
-- drop table if exists public.studyspace_game_questions;
-- drop table if exists public.studyspace_game_catalog;
-- restore student_xp_events_event_type_check from the prior migration definition.
 then
    raise exception 'This word challenge is not configured correctly';
  end if;

  v_guesses := v_session.letter_guesses;
  v_wrong := v_session.incorrect_guesses;
  if not (lower(p_letter) = any(v_guesses)) then
    v_guesses := array_append(v_guesses, lower(p_letter));
    if position(lower(p_letter) in v_word) = 0 then
      v_wrong := v_wrong + 1;
    end if;
  end if;

  select string_agg(
    case when substring(v_word from letters.position for 1) = any(v_guesses)
      then substring(v_word from n for 1) else '_' end,
    ' ' order by letters.position
  )
  into v_pattern
  from generate_series(1, char_length(v_word)) as letters(position);

  v_solved := position('_' in v_pattern) = 0;
  v_failed := v_wrong >= 6 and not v_solved;

  update public.studyspace_game_sessions
  set letter_guesses = v_guesses,
      incorrect_guesses = v_wrong,
      status = case when v_failed then 'completed' else status end,
      score = case when v_failed then 0 else score end,
      submitted_at = case when v_failed then clock_timestamp() else submitted_at end,
      updated_at = clock_timestamp()
  where id = v_session.id;

  if v_failed then
    insert into public.audit_events (actor_id, event_type, target_type, target_id, details)
    values (v_user, 'learner_game_failed', 'studyspace_game_session', v_session.id::text,
      jsonb_build_object('game_key', 'the_rescue', 'incorrect_guesses', v_wrong));
  end if;

  return query select v_pattern, v_wrong, greatest(0, 6 - v_wrong), v_solved, v_failed;
end;
$function$;

revoke all on function public.guess_studyspace_game_letter(uuid, text) from public, anon;
grant execute on function public.guess_studyspace_game_letter(uuid, text) to authenticated;

create or replace function public.submit_studyspace_game(
  p_session_id uuid,
  p_answer jsonb,
  p_duration_seconds integer
)
returns table (session_id uuid, score integer, max_score integer, xp_awarded integer, total_xp bigint, level integer)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_user uuid := (select auth.uid());
  v_session public.studyspace_game_sessions%rowtype;
  v_answer_key jsonb;
  v_correct boolean := false;
  v_xp_today integer := 0;
  v_award integer := 0;
  v_total_xp bigint := 0;
  v_level integer := 1;
  v_local_date date := timezone('Africa/Mbabane', now())::date;
begin
  if v_user is null or not public.is_active_studyspace_learner() then
    raise exception 'An active learner account is required';
  end if;
  if p_session_id is null or p_answer is null
     or octet_length(p_answer::text) > 4096
     or p_duration_seconds is null or p_duration_seconds not between 1 and 3600 then
    raise exception 'The game answer or duration is invalid';
  end if;
  perform private.enforce_studyspace_gamification_rate_limit('game_submit', 20, 60);

  select s, q.answer_key
    into v_session, v_answer_key
  from public.studyspace_game_sessions s
  join public.studyspace_game_questions q on q.id = s.question_id
  where s.id = p_session_id and s.learner_id = v_user
  for update of s;

  if not found then
    raise exception 'This game session is not available';
  end if;

  if v_session.status = 'completed' then
    select greatest(0, coalesce(sum(e.points), 0))::bigint into v_total_xp
    from public.student_xp_events e where e.learner_id = v_user;
    v_level := floor(sqrt(v_total_xp::numeric / 100))::integer + 1;
    return query select v_session.id, v_session.score, v_session.max_score,
      v_session.xp_awarded, v_total_xp, v_level;
    return;
  end if;

  if v_session.status <> 'started' or v_session.expires_at <= clock_timestamp() then
    raise exception 'This game session has expired. Start a new round';
  end if;

  v_correct := case
    when jsonb_typeof(v_answer_key) = 'array' then v_answer_key @> jsonb_build_array(p_answer)
    when jsonb_typeof(v_answer_key) = 'string' and jsonb_typeof(p_answer) = 'string'
      then lower(btrim(v_answer_key #>> '{}')) = lower(btrim(p_answer #>> '{}'))
    else v_answer_key = p_answer
  end;

  update public.studyspace_game_sessions
  set status = 'completed',
      score = case when v_correct then v_session.max_score else 0 end,
      duration_seconds = p_duration_seconds,
      submitted_at = clock_timestamp(),
      updated_at = clock_timestamp()
  where id = v_session.id;

  if v_correct then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(v_user::text || ':game-xp:' || v_local_date::text, 0)
    );
    select coalesce(sum(e.points), 0)::integer into v_xp_today
    from public.student_xp_events e
    where e.learner_id = v_user
      and e.event_type = 'game_completed'
      and e.metadata ->> 'activity_date' = v_local_date::text;

    if v_xp_today < 100 then
      v_award := least(10, 100 - v_xp_today);
      insert into public.student_xp_events (
        learner_id, event_key, event_type, points, metadata
      ) values (
        v_user,
        'game-session:' || v_session.id::text,
        'game_completed',
        v_award,
        jsonb_build_object(
          'game_key', v_session.game_key,
          'session_id', v_session.id,
          'score', v_session.max_score,
          'activity_date', v_local_date
        )
      )
      on conflict (learner_id, event_key) do nothing;
    end if;
  end if;

  perform private.record_studyspace_daily_activity(v_user, v_local_date, 0, 0, 0, 0);
  perform private.evaluate_studyspace_badges(v_user);

  update public.studyspace_game_sessions
  set xp_awarded = v_award, updated_at = clock_timestamp()
  where id = v_session.id;

  insert into public.audit_events (actor_id, event_type, target_type, target_id, details)
  values (v_user, 'learner_game_completed', 'studyspace_game_session', v_session.id::text,
    jsonb_build_object('game_key', v_session.game_key, 'score', case when v_correct then v_session.max_score else 0 end, 'xp_awarded', v_award));

  select greatest(0, coalesce(sum(e.points), 0))::bigint into v_total_xp
  from public.student_xp_events e where e.learner_id = v_user;
  v_level := floor(sqrt(v_total_xp::numeric / 100))::integer + 1;

  return query select v_session.id,
    case when v_correct then v_session.max_score else 0 end,
    v_session.max_score, v_award, v_total_xp, v_level;
end;
$function$;

revoke all on function public.submit_studyspace_game(uuid, jsonb, integer) from public, anon;
grant execute on function public.submit_studyspace_game(uuid, jsonb, integer) to authenticated;

commit;

-- Rollback:
-- drop function if exists public.submit_studyspace_game(uuid, jsonb, integer);
-- drop function if exists public.start_studyspace_game(text, uuid);
-- drop function if exists public.get_studyspace_game_catalog();
-- drop table if exists public.studyspace_game_sessions;
-- drop table if exists public.studyspace_game_questions;
-- drop table if exists public.studyspace_game_catalog;
-- restore student_xp_events_event_type_check from the prior migration definition.
