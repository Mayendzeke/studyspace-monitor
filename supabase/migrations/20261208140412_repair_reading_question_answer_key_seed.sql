-- Repair the first reading collection's private answer-key seeding.
-- Question rows and answer keys are deliberately written in separate SQL statements:
-- data-modifying CTEs share a snapshot, so a sibling INSERT cannot see the newly
-- inserted public question rows when joining them to create private keys.

CREATE TEMP TABLE _studyspace_reading_question_seed (
  slug text NOT NULL,
  chapter_number integer NOT NULL,
  question_type text NOT NULL,
  prompt text NOT NULL,
  options jsonb NOT NULL,
  answer text NOT NULL,
  accepted_answers jsonb NOT NULL,
  explanation text NOT NULL,
  language text NOT NULL,
  skill text NOT NULL,
  difficulty text NOT NULL,
  sort_order integer NOT NULL,
  PRIMARY KEY (slug, chapter_number, sort_order)
) ON COMMIT DROP;

INSERT INTO _studyspace_reading_question_seed (
  slug,chapter_number,question_type,prompt,options,answer,accepted_answers,
  explanation,language,skill,difficulty,sort_order
) VALUES
  ('the-river-remembers',1,'multiple_choice','Which statement is an observation rather than an explanation?',
   '["The river is angry.","The water looks browner than yesterday.","The workers caused the problem.","The river is unsafe forever."]'::jsonb,
   'The water looks browner than yesterday.','[]'::jsonb,
   'It reports what the learners directly noticed without claiming to know the cause.','English','literal','easy',1),
  ('the-river-remembers',1,'short_answer','Why did Mrs Dlamini ask the learners to separate what they knew from what they still needed to find out?',
   '[]'::jsonb,'To stop guesses being treated as facts and to guide a fair investigation.',
   '["To distinguish evidence from assumptions."]'::jsonb,
   'A careful investigation begins with observations and tests explanations using evidence.','English','critical_thinking','medium',2),
  ('the-river-remembers',2,'multiple_choice','What does turbidity describe?',
   '["How deep a river is","How cloudy a liquid is because of particles","How fast a river flows","How salty the water tastes"]'::jsonb,
   'How cloudy a liquid is because of particles','[]'::jsonb,
   'Turbidity concerns the cloudiness caused by suspended particles.','English','vocabulary','easy',1),
  ('the-river-remembers',2,'short_answer','Why did the comparison between the upper and lower sample points help the class?',
   '[]'::jsonb,'It showed that the water looked clearer above the bridge and cloudier below the bend, giving the class a more focused question.',
   '["It helped narrow the investigation without proving the cause."]'::jsonb,
   'The comparison narrowed the investigation but did not prove the cause.','English','inferential','medium',2),
  ('the-river-remembers',3,'multiple_choice','Why did the class use a tray model with soil and grass roots?',
   '["To prove exactly who caused the river problem","To show how roots can help hold soil in place","To measure the river temperature","To decide whether the water was safe to drink"]'::jsonb,
   'To show how roots can help hold soil in place','[]'::jsonb,
   'The model illustrates one process: roots help anchor soil and reduce the amount washed away.','English','literal','easy',1),
  ('the-river-remembers',3,'short_answer','What limitation of the classroom model did Mrs Dlamini explain?',
   '[]'::jsonb,'The model helped explain one process but could not prove every detail about the real river.',
   '["It simplified reality and could not prove the full cause."]'::jsonb,
   'A model simplifies reality. Learners should understand what it can and cannot show.','English','critical_thinking','hard',2),
  ('the-river-remembers',4,'multiple_choice','Why did Thandeka avoid blaming the workers at the meeting?',
   '["She had no interest in the river","She wanted to hide the evidence","The available observations did not prove who or what caused the change","The meeting had already ended"]'::jsonb,
   'The available observations did not prove who or what caused the change','[]'::jsonb,
   'The story distinguishes a possible cause from a proven cause and asks learners to be fair.','English','inferential','medium',1),
  ('the-river-remembers',4,'short_answer','Name two actions the community agreed to take to reduce soil washing into the river.',
   '[]'::jsonb,'Clear the blocked channel safely, slow runoff where suitable, or plant ground cover on the exposed slope.',
   '["Clear the drainage channel and plant ground cover."]'::jsonb,
   'The community chose practical steps while keeping safety and permission in view.','English','literal','medium',2),
  ('the-river-remembers',5,'multiple_choice','What is the main lesson of the ending?',
   '["One photograph can solve every environmental problem","Good investigations are honest about evidence and uncertainty","Rivers never change after rain","Communities should avoid working together"]'::jsonb,
   'Good investigations are honest about evidence and uncertainty','[]'::jsonb,
   'Thandeka explains what was learned, what remains unknown and why monitoring should continue.','English','critical_thinking','medium',1),
  ('the-river-remembers',5,'short_answer','Give one reason why a clearer-looking river should not automatically be declared safe to drink.',
   '[]'::jsonb,'Appearance alone cannot confirm water quality; appropriate testing and responsible guidance are needed.',
   '["Water quality needs testing; colour alone cannot prove safety."]'::jsonb,
   'The story explicitly distinguishes visual appearance from verified water safety.','English','critical_thinking','hard',2),
  ('the-lantern-ledger',1,'multiple_choice','Which costs did Lindiwe nearly forget to include?',
   '["The colour of the sky","Packaging and transport","The name of the market","The day of the week"]'::jsonb,
   'Packaging and transport','[]'::jsonb,
   'Shared supplies and transport are still costs even when they are easy to overlook.','English','literal','easy',1),
  ('the-lantern-ledger',1,'short_answer','Why would selling every lantern at too low a price still be a problem?',
   '[]'::jsonb,'The money received might not cover the costs of making and selling the lanterns.',
   '["The revenue might be lower than the total costs."]'::jsonb,
   'Sales are revenue; a business must compare revenue with costs to understand whether it has made a profit.','English','inferential','medium',2),
  ('the-lantern-ledger',2,'multiple_choice','What caused the cash total not to match the first sales record?',
   '["A customer stole a lantern","The helper lost the notebook","One sale had been counted twice","The market closed early"]'::jsonb,
   'One sale had been counted twice','[]'::jsonb,
   'Checking the entries revealed a recording error rather than theft.','English','literal','easy',1),
  ('the-lantern-ledger',2,'short_answer','Why did Lindiwe correct the figure with a line instead of erasing it?',
   '[]'::jsonb,'So the notebook kept a transparent record of the mistake and its correction.',
   '["So the original mistake and its correction could still be seen."]'::jsonb,
   'An honest ledger preserves a trace of changes so records can be understood and checked.','English','inferential','medium',2),
  ('the-lantern-ledger',3,'multiple_choice','What did Lindiwe decide to do before making another batch?',
   '["Spend all the money","Ignore what customers said","Review the records and test improvements","Double the price immediately"]'::jsonb,
   'Review the records and test improvements','[]'::jsonb,
   'She used sales and feedback to guide the next decision.','English','literal','easy',1),
  ('the-lantern-ledger',3,'short_answer','Why are money figures not the whole story of a good business, according to Lindiwe?',
   '[]'::jsonb,'A business must also be safe, fair and honest, and its product should work as promised.',
   '["It must treat customers fairly and provide a safe, reliable product."]'::jsonb,
   'The story combines financial measures with responsibility to customers.','English','critical_thinking','medium',2),
  ('tiko-and-the-rain-drum',1,'multiple_choice','What made the old drum produce its hollow sound?',
   '["A hidden animal","The loose lid moving against the rim in the wind","Water falling inside it","Tiko beating it every morning"]'::jsonb,
   'The loose lid moving against the rim in the wind','[]'::jsonb,
   'The class discovers a simple physical cause: the moving lid vibrates against the rim.','English','literal','easy',1),
  ('tiko-and-the-rain-drum',1,'short_answer','Why did the children plan for adults to install and manage the collection barrel?',
   '[]'::jsonb,'Because the collection system needs safe installation and adult guidance, especially around stored water.',
   '["Adults were responsible for making the system safe."]'::jsonb,
   'The story assigns safety-sensitive work to responsible adults.','English','inferential','medium',2),
  ('tiko-and-the-rain-drum',2,'multiple_choice','What helped the school garden use water carefully?',
   '["Watering every plant all day","A schedule and checking the soil before watering","Leaving the barrel open","Letting one child do every job"]'::jsonb,
   'A schedule and checking the soil before watering','[]'::jsonb,
   'A schedule shares responsibility and checking the soil avoids unnecessary watering.','English','literal','easy',1),
  ('tiko-and-the-rain-drum',2,'short_answer','What does the rain drum come to represent by the end of the story?',
   '[]'::jsonb,'A reminder to notice what is happening, make a safe plan and share the work.',
   '["Observation, preparation and cooperation."]'::jsonb,
   'The drum becomes a symbol of observation, preparation and cooperation.','English','critical_thinking','medium',2),
  ('nala-and-the-wind-map',1,'multiple_choice','What did Nala record in her notebook?',
   '["Only what she hoped would happen","The wind ribbon direction, date and time","The names of all the neighbours","The amount of rain in every country"]'::jsonb,
   'The wind ribbon direction, date and time','[]'::jsonb,
   'She used a consistent observation and recorded when it was made.','English','literal','easy',1),
  ('nala-and-the-wind-map',1,'short_answer','Why did Nala refuse to predict Monday’s wind from only two observations?',
   '[]'::jsonb,'Two observations were too little information to make a reliable prediction.',
   '["Two readings were not enough evidence for a reliable forecast."]'::jsonb,
   'Nala distinguishes limited observations from a supported forecast.','English','inferential','medium',2),
  ('nala-and-the-wind-map',2,'multiple_choice','Why did the class use the same place and time for its observations?',
   '["To make the chart look colourful","To make observations easier to compare","To guarantee the weather would stay the same","To avoid writing dates"]'::jsonb,
   'To make observations easier to compare','[]'::jsonb,
   'A consistent method makes comparisons more meaningful.','English','critical_thinking','medium',1),
  ('nala-and-the-wind-map',2,'short_answer','What is the difference between a pattern and a forecast in Nala’s investigation?',
   '[]'::jsonb,'A pattern is noticed in recorded observations; a forecast estimates future weather using more information and scientific methods.',
   '["A pattern describes what has been observed; a forecast estimates what may happen next."]'::jsonb,
   'The story values careful language and does not overstate what a small class chart can predict.','English','vocabulary','hard',2);

-- First persist public prompts as drafts. No learner can see them at this stage.
INSERT INTO public.studyspace_book_chapter_questions (
  chapter_id,question_type,prompt,options,language,skill,difficulty,sort_order,status,created_at,updated_at
)
SELECT
  c.id,s.question_type,s.prompt,s.options,s.language,s.skill,s.difficulty,s.sort_order,'draft',now(),now()
FROM _studyspace_reading_question_seed s
JOIN public.studyspace_books b ON b.slug=s.slug
JOIN public.studyspace_book_chapters c ON c.book_id=b.id AND c.chapter_number=s.chapter_number
WHERE b.slug IN ('the-river-remembers','the-lantern-ledger','tiko-and-the-rain-drum','nala-and-the-wind-map')
ON CONFLICT (chapter_id,sort_order) DO UPDATE SET
  question_type=excluded.question_type,
  prompt=excluded.prompt,
  options=excluded.options,
  language=excluded.language,
  skill=excluded.skill,
  difficulty=excluded.difficulty,
  updated_at=now()
WHERE public.studyspace_book_chapter_questions.status='draft';

-- The rows now exist and can be joined to their private answer-key records.
INSERT INTO private.studyspace_book_question_answer_keys (
  question_id,answer_key,accepted_answers,explanation,created_by,updated_by,updated_at
)
SELECT
  q.id,to_jsonb(s.answer),s.accepted_answers,s.explanation,null,null,now()
FROM _studyspace_reading_question_seed s
JOIN public.studyspace_books b ON b.slug=s.slug
JOIN public.studyspace_book_chapters c ON c.book_id=b.id AND c.chapter_number=s.chapter_number
JOIN public.studyspace_book_chapter_questions q ON q.chapter_id=c.id AND q.sort_order=s.sort_order
ON CONFLICT (question_id) DO UPDATE SET
  answer_key=excluded.answer_key,
  accepted_answers=excluded.accepted_answers,
  explanation=excluded.explanation,
  updated_at=now();

-- Publish each prompt only after the corresponding private answer key exists.
UPDATE public.studyspace_book_chapter_questions q
SET status='published',updated_at=now()
FROM _studyspace_reading_question_seed s
JOIN public.studyspace_books b ON b.slug=s.slug
JOIN public.studyspace_book_chapters c ON c.book_id=b.id AND c.chapter_number=s.chapter_number
WHERE q.chapter_id=c.id
  AND q.sort_order=s.sort_order
  AND q.status='draft'
  AND EXISTS (
    SELECT 1 FROM private.studyspace_book_question_answer_keys k
    WHERE k.question_id=q.id
  );

