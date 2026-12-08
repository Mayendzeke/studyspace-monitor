-- First original Study Space literature batch.
-- Manuscripts enter editorial review only after complete chapter records exist.
-- Comprehension answer keys are stored privately; learner-facing prompts are published
-- but remain inaccessible until their parent manuscript is approved and published.

CREATE TEMP TABLE _studyspace_seed_books (
  slug text PRIMARY KEY,
  id uuid NOT NULL
) ON COMMIT DROP;

INSERT INTO public.studyspace_books (
  slug,title,author,language,genre,education_level,audience_levels,audience_grades,
  age_min,age_max,reading_length,synopsis,learning_outcomes,
  estimated_read_minutes,editorial_notes,language_review_status,status,version,
  created_at,updated_at
) VALUES
(
  'the-river-remembers','The River Remembers','Study Space Editorial','English',
  'Environmental mystery','Primary',ARRAY['Primary','Secondary High'],ARRAY[]::text[],
  10,16,'long',
  'When a familiar river turns cloudy after a storm, two friends learn to separate observation from assumption. Their investigation follows rain, soil and a hillside drainage channel, bringing a school and its neighbours together to care for the landscape around their water.',
  ARRAY['Distinguish observation from assumption and conclusion','Explain turbidity, erosion and runoff','Use comparisons and repeated observations as evidence','Recognise the limits of models and visual inspection','Plan responsible community action'],
  35,'Original Study Space fiction. Environmental science is taught through observation and evidence. Learners are told not to taste river water or handle unknown waste. Ready for founder editorial approval.','not_required','draft',1,now(),now()
),
(
  'the-lantern-ledger','The Lantern Ledger','Study Space Editorial','English',
  'Realistic fiction · financial literacy','Secondary High',ARRAY['Secondary High','High School'],ARRAY[]::text[],
  13,17,'short',
  'A young maker prepares for a community market and discovers that a promising idea needs more than enthusiasm. With a notebook, honest records and careful calculations, she learns to price fairly, plan for costs and build trust.',
  ARRAY['Distinguish revenue, cost and profit','Prepare a simple budget and sales record','Explain why accurate records matter','Evaluate pricing and reinvestment decisions'],
  22,'Original Study Space fiction supporting practical financial literacy. All market figures and business examples are fictional classroom material. Ready for founder editorial approval.','not_required','draft',1,now(),now()
),
(
  'tiko-and-the-rain-drum','Tiko and the Rain Drum','Study Space Editorial','English',
  'Children’s story · nature and cooperation','Primary',ARRAY['Primary'],ARRAY[]::text[],
  9,11,'short',
  'Tiko hears a hollow sound from an old drum whenever the wind moves through the school yard. With help from friends, the sound becomes a reminder to prepare safely for rain, care for a garden and share responsibility.',
  ARRAY['Explain a simple rainwater collection idea','Identify the role of teamwork and shared responsibility','Recognise safe handling rules for stored water'],
  12,'Original age-appropriate story. Stored rainwater is used only as adults direct; the story does not recommend drinking untreated water. Ready for founder editorial approval.','not_required','draft',1,now(),now()
),
(
  'nala-and-the-wind-map','Nala and the Wind Map','Study Space Editorial','English',
  'Children’s story · science and curiosity','Primary',ARRAY['Primary'],ARRAY[]::text[],
  9,12,'short',
  'Nala wonders why the washing line points in different directions. A week of careful drawings turns a small question into a classroom weather chart and teaches the difference between noticing a pattern and making a reliable forecast.',
  ARRAY['Record direction and time consistently','Distinguish a pattern from certainty','Explain why forecasts need more than a few observations'],
  12,'Original science story. The observations are fictional and are not a weather forecast. Ready for founder editorial approval.','not_required','draft',1,now(),now()
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO _studyspace_seed_books(slug,id)
SELECT slug,id
FROM public.studyspace_books
WHERE slug IN ('the-river-remembers','the-lantern-ledger','tiko-and-the-rain-drum','nala-and-the-wind-map')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.studyspace_book_chapters (
  book_id,chapter_number,title,body,word_count,version,glossary,created_at,updated_at
)
SELECT b.id,s.chapter_number,s.title,s.body,
       cardinality(regexp_split_to_array(btrim(s.body),'\s+')),
       1,s.glossary,now(),now()
FROM _studyspace_seed_books b
JOIN (
  VALUES
  ('the-river-remembers',1,'The Colour of Yesterday',
$river1$The first thing Thandeka noticed was the colour.

Yesterday, the river below the footbridge had been clear enough for her to see pale stones resting on its bed. This morning it looked like tea stirred with too much milk. Brown water moved around the bend, carrying leaves and threads of grass. A branch had caught against the rocks.

“Perhaps the river is angry,” Sipho said.

“Rivers do not get angry,” Thandeka replied, although she was not sure what had changed.

At school, their science teacher, Mrs Dlamini, asked each learner to choose a question they could investigate. Thandeka had written, Why do rivers sometimes become muddy? Now the question seemed to be waiting for her.

At break they showed Mrs Dlamini a photograph taken from the footbridge. She did not tell them what had caused the colour.

“What have you observed?” she asked.

“The water is browner than yesterday,” said Thandeka.

“And what have you concluded?”

Sipho thought for a moment. “We have not concluded anything yet.”

Mrs Dlamini smiled. “An observation is what you notice. An explanation is an idea that must be tested.”

She reminded them never to taste river water or touch unknown waste. Their investigation would use photographs and notes, with any water samples collected and sealed by an adult. The class would continue using its normal safe water supply.

That afternoon, Thandeka opened a clean notebook. She drew two boxes: What we know and What we still need to find out. Under the first she wrote: The water looks different. Under the second she wrote: Where does the change begin?

For the first time, the muddy river seemed less like a mystery and more like a question they could answer carefully.$river1$,
'[{"term":"observation","definition":"Something noticed directly using the senses or a measuring tool.","example":"The water looked cloudy."},{"term":"conclusion","definition":"A judgement reached after considering information and evidence.","example":"The class waited for more evidence before choosing an explanation."}]'::jsonb),
  ('the-river-remembers',2,'Two Places, One Question',
$river2$On Saturday, Thandeka and Sipho met Mrs Dlamini and a group of adults at the footbridge. They did not enter the river. Mrs Dlamini marked two safe places from the bank: one above the footbridge and one below the bend.

An adult collected small, sealed samples. The learners labelled the containers with the place, date and time. They also photographed the river from the same marked positions. A simple turbidity tube, used by the teacher, helped the class compare how easily a dark line could be seen through the water.

The sample from above the bridge was clearer. The one from below the bend was cloudier. That difference did not prove where the problem began, but it gave them a better question.

“Could the rain have carried soil down the slope?” Sipho asked.

Mrs Dlamini pointed to the reddish paths on the hillside. Some patches were covered with grass. Others were bare, with narrow lines cut into the earth.

“When rain falls on bare soil, moving water can carry small particles downhill. We call that erosion.”

Thandeka wrote the new word in her notebook. She added a sketch of the slope and arrows showing where water might travel.

They compared the photographs with one taken after the previous week's storm. The picture after the storm showed more exposed soil than the earlier one. The class now had a possible explanation and a way to investigate it. They still needed more observations, and they needed to listen to people who knew the area well.$river2$,
'[{"term":"turbidity","definition":"The cloudiness of a liquid caused by tiny particles suspended in it."},{"term":"erosion","definition":"The wearing away and movement of soil or rock by water, wind or other forces."},{"term":"drainage","definition":"The movement or removal of excess water from an area."}]'::jsonb),
  ('the-river-remembers',3,'The Hill Above the Bend',
$river3$Mrs Dlamini invited the class to walk along the public path above the river with a community guide. They stayed on the path and asked permission before taking photographs near anyone’s property.

The guide, Mr Mamba, remembered that the hillside had once held thick grass. During recent work on the path, a section had been cleared. The grass had not yet grown back, and a temporary channel was partly filled with leaves and loose soil.

“Does that mean the workers caused the muddy water?” Sipho asked.

“We cannot say that,” Mr Mamba answered. “We know the ground is bare and the channel is blocked. We must separate what we have seen from what we suspect.”

Thandeka liked that answer. It was fair, even though it did not give them a simple villain.

The class made a small map. They marked the footbridge, the upper sample point, the lower bend and the drainage channel. They added arrows for the direction of the slope and places where rainwater might collect.

Back in the classroom, they placed soil from a bare patch and soil held together by grass roots into two clear trays. Mrs Dlamini poured the same measured amount of water over each tray. The bare soil lost more particles. The soil with roots stayed more firmly in place.

“It is a model,” she explained. “It helps us understand one process, but it does not prove everything about the river.”

The learners wrote down what the model showed and what it could not show. They planned to repeat their photographs after the next rainfall. To care for the river, they would need to understand the land around it.$river3$,
'[{"term":"model","definition":"A simplified representation used to explore or explain how something may work."},{"term":"root system","definition":"The network of roots that anchors a plant and absorbs water and nutrients."},{"term":"evidence","definition":"Information used to support or challenge an explanation."}]'::jsonb),
  ('the-river-remembers',4,'A Meeting of Ideas',
$river4$At the community meeting, Thandeka stood beside the map. Her hands felt cold, but she began with the facts.

“We compared two places,” she said. “The sample below the bend was cloudier than the sample above it. We observed bare soil and a blocked drainage channel on the slope. Our classroom model showed that uncovered soil can wash away more easily.”

She paused. “We do not know whether this is the only cause. We want to keep observing.”

An older neighbour suggested clearing the channel. A farmer recommended planting grass along the exposed soil. A parent asked how they would know whether the work helped.

The group agreed on a careful plan. Adults would clear the blocked channel safely and with permission. They would slow runoff where suitable, without blocking the natural flow of water. The school garden club would help plant ground cover on an agreed patch. No learner would enter the channel or handle unknown material.

They also agreed to keep taking photographs from the same safe points. If the water remained unusually cloudy, they would contact the responsible local water or environmental office for advice and testing. Nobody would announce that the river was safe to drink simply because it looked clearer.

Sipho drew a small chart: date, rainfall, upper-site appearance, lower-site appearance and notes.

“Science is not only a thing inside a laboratory,” he whispered. “It is also how people make decisions together.”

Thandeka smiled. The meeting had not produced one perfect answer. It had produced a plan that many people understood and could help improve.$river4$,
'[{"term":"runoff","definition":"Water that flows over the land surface after rain or other input."},{"term":"ground cover","definition":"Plants or other protective material covering soil and helping reduce erosion."},{"term":"responsible","definition":"Acting carefully and considering the effects of your choices."}]'::jsonb),
  ('the-river-remembers',5,'What the River Kept',
$river5$The next storm arrived two weeks later. Rain tapped the classroom windows during the morning lesson, and the learners wondered what they would find.

They waited until the weather was safe and the adults had checked the path. At the footbridge, the river was still brown after the rain, but the photographs showed that the lower bend did not become as cloudy as it had after the earlier storm. The drainage channel was open, and the planted strip held the soil in place.

They repeated their observations over several weeks. Some days the river looked clearer. After heavy rain, it still carried sediment. The class learned that one improved photograph could not prove that a river was clean or that the problem was solved forever.

Mrs Dlamini helped them compare the dates. They noticed that cloudiness often increased after strong rain and then reduced as particles settled or moved downstream. Their record was more useful than a single guess because it showed change over time.

At the end of term, Thandeka presented the map and chart to the school. She did not say that the river was perfect. She said that the community had identified a place where soil was washing away, taken steps to protect the slope and made a plan to keep watching.

Sipho had added one final line to the chart: Questions we still have.

There were several.

Thandeka understood that a good investigation did not have to end with every mystery solved. It had to be honest about what was known, careful about what was uncertain and useful enough to guide the next step.

On the walk home, the river moved beneath the bridge. It carried leaves, reflections and the colours of the sky. It also carried the memory of every choice made along its banks.

Thandeka opened her notebook and wrote one final sentence:

A river remembers what a community does beside it.$river5$,
'[{"term":"sediment","definition":"Small particles of soil, sand or other material carried by water and later deposited."},{"term":"trend","definition":"A pattern of change noticed across several observations or measurements."},{"term":"uncertainty","definition":"A limit in what is known or what the evidence can prove."}]'::jsonb),
  ('the-lantern-ledger',1,'A Price That Made Sense',
$lantern1$Lindiwe had made twelve small solar lanterns from safe, reusable jars, recycled card and inexpensive lights. She planned to sell them at the Saturday market. Her friends liked the idea, but her aunt asked a question Lindiwe had not considered.

“How much does each lantern cost you to make?”

Lindiwe guessed. She had bought a packet of lights, string, labels and glue over several days. She could remember the total of one receipt, but not the others.

Her aunt gave her a ruled notebook. “A business needs a memory that is more reliable than a person’s guess.”

Together they listed the materials and the amount paid for each. They divided the shared materials across the twelve lanterns. They also included a small amount for transport and packaging. Lindiwe was surprised: the jars had been free, but the lanterns were not.

She wrote the total cost on the first page and divided it by twelve to estimate the cost of one lantern. Then she added a fair amount for her time and a small surplus that could help her replace materials.

“If I set the price too low, I may sell everything and still lose money,” she said.

“Exactly,” her aunt replied. “And if the price is too high, people may choose something else. A good price needs arithmetic and judgement.”

Lindiwe wrote the word budget above the figures. Her market plan was beginning to look like something she could explain.$lantern1$,
'[{"term":"budget","definition":"A plan showing expected money coming in and going out."},{"term":"cost","definition":"The money or resources needed to make or provide something."},{"term":"surplus","definition":"An amount remaining after costs or planned needs have been covered."}]'::jsonb),
  ('the-lantern-ledger',2,'The Missing Coin',
$lantern2$On market morning, Lindiwe arranged her lanterns on a cloth and placed a small sign beside them. She kept the notebook and a pencil in a tin under the table.

By midday she had sold five lanterns. Two customers paid with larger notes, and she returned their change. A younger buyer asked whether she could pay later. Lindiwe politely explained that she could not offer credit that day because she needed the money to replace the materials.

When she counted the cash, the total was less than the sales column in her notebook.

Her first thought was that someone had taken a coin. She almost accused the boy who had helped carry the table, but then she stopped. The boy had been beside her all morning, helping customers and arranging the display.

They checked the records. One customer had paid with two coins and a note, but Lindiwe had written down the amount before giving the correct change. She had counted the sale twice.

It was a small mistake, not theft.

Lindiwe corrected the entry with a single line through the wrong figure, wrote the right amount beside it and added her initials. She did not erase the mistake. The notebook now showed what had happened.

At the end of the day she counted the cash again. The total matched her corrected record. She had sold eight lanterns and had enough to cover their costs, with a little left over.

The missing coin had been a missing step in her thinking. Lindiwe learned that careful records were not about proving she never made mistakes. They were about making mistakes visible and correcting them honestly.$lantern2$,
'[{"term":"revenue","definition":"Money received from sales before costs are deducted."},{"term":"credit","definition":"An arrangement in which payment is made later rather than immediately."},{"term":"record","definition":"A written or stored account of an event, transaction or measurement."}]'::jsonb),
  ('the-lantern-ledger',3,'The Next Market',
$lantern3$The following week, Lindiwe did not rush to make more lanterns. First she looked at her notebook.

Eight had sold. Four had remained. She wrote down the questions she wanted to answer: Which designs had people chosen? Which materials had cost the most? Had the time spent making each lantern been reasonable? Would a smaller size be useful?

She asked customers what they liked and listened without arguing. Some wanted brighter light. Others wanted a handle that was easier to carry. One person suggested a version for a desk, but Lindiwe knew she would need to test its stability before making any promise.

She compared the cost of the original design with the cost of a smaller one. She also set aside part of the surplus for replacing supplies. Her aunt reminded her that money left after a market day was not automatically money she should spend.

“Some of it belongs to the next batch,” Lindiwe said.

At school, she showed her class the ledger. She explained revenue, costs and profit, and described the mistake she had corrected. A classmate asked whether a business was successful only when it made money.

Lindiwe thought about it. “Money matters because it helps the project continue. But a good business also has to be safe, fair and honest. If the lantern breaks or the buyer feels cheated, the figures are not the whole story.”

She wrote a new heading on the next page: Improvements to test.

The notebook was no longer just a list of sales. It had become a tool for making better decisions.$lantern3$,
'[{"term":"profit","definition":"The amount left when total costs are subtracted from revenue."},{"term":"customer feedback","definition":"Comments or suggestions from people who use or buy a product."},{"term":"reinvest","definition":"To put part of a business’s earnings back into the business."}]'::jsonb),
  ('tiko-and-the-rain-drum',1,'A Sound in the Yard',
$tiko1$Tiko heard the sound every afternoon.

When the wind crossed the school yard, an old empty drum beside the garden made a soft dum-dum-dum. The other children called it the rain drum, although it had never made rain.

Tiko wondered why the sound changed. Some days it was loud. On other days it was quiet.

Their teacher, Gogo Mkhonta, helped the class look closely. The drum had a loose lid, and the wind moved it against the rim. The sound was not a message from the clouds. It was a simple vibration.

“What else can we do when we hear that sound?” Tiko asked.

The school garden was dry. The class had planted beans and spinach, but they often forgot to collect water when it rained. Gogo Mkhonta suggested that the children draw a plan for a safe rainwater collection barrel. Adults would install it, cover it securely and decide how the stored water could be used.

Tiko drew a roof, a gutter and a barrel with a lid. His friend Zanele added a small sign: Water for the garden.

The class agreed that nobody should drink from the barrel. They would keep it covered, use it only as the adults instructed and wash their hands after gardening.

The old drum made another hollow sound. This time Tiko smiled.

“Maybe it can remind us to prepare,” he said.$tiko1$,
'[{"term":"vibration","definition":"A repeated movement that can produce a sound."},{"term":"gutter","definition":"A channel along a roof edge that carries rainwater."},{"term":"harvest","definition":"To collect a crop or gather a useful resource."}]'::jsonb),
  ('tiko-and-the-rain-drum',2,'A Garden That Shared',
$tiko2$The next rainy day came while the children were in class. Water ran from the roof and splashed onto the path. Their teacher asked the class to watch from the doorway, away from the slippery ground.

After the rain, the adults checked the collection barrel. Its lid was secure, and a simple screen kept leaves out of the gutter. Gogo Mkhonta showed the children how the adults would use the stored water for the garden. The children were given a watering schedule so that every group had a turn.

At first, Tiko wanted to water every plant himself. Zanele reminded him that the garden belonged to the whole class. They divided the jobs: one group checked the soil, another filled the watering cans under adult supervision, and another wrote the dates on a chart.

Soon the beans stood taller. The spinach leaves spread like small green hands. The class did not use more water than the garden needed. They learned to check the soil before watering.

Tiko painted a new picture for the barrel. It showed a roof, a drop of rain and many hands around a seedling.

The old drum still made its dum-dum sound when the wind moved the lid. It was no longer a mysterious instrument. It had become a reminder of three things: notice what is happening, make a safe plan and share the work.

When visitors asked who had helped the garden, Tiko pointed to the whole class.

“A garden grows better when everybody cares for it,” he said.$tiko2$,
'[{"term":"schedule","definition":"A plan showing when a task should be done."},{"term":"screen","definition":"A mesh or barrier that lets water pass while catching larger material."},{"term":"supervision","definition":"Guidance from a responsible person while a task is done."}]'::jsonb),
  ('nala-and-the-wind-map',1,'The Washing Line Clue',
$nala1$Nala liked questions more than guesses.

One Tuesday afternoon, she noticed that the washing on the line behind her home was blowing towards the east. The next day it leaned the other way. She asked her grandfather whether the wind had changed its mind.

“The wind has no mind,” he laughed. “But it does have a direction. How could you find out which way it is moving?”

Nala made a small wind ribbon with a strip of light cloth tied to a stick. With an adult beside her, she stood in an open, safe place away from roads and overhead wires. She watched the ribbon and drew an arrow in her notebook.

On the first day the ribbon pointed north-east. On the second day it pointed south. She wrote the date and time beside each arrow.

At school she showed her teacher, Mr Dube. He asked whether two observations were enough to predict tomorrow’s weather.

Nala shook her head. “No. They only tell us what happened at those times.”

Mr Dube smiled. “That is the difference between observing a pattern and claiming certainty.”

Nala decided to collect more information. She would compare the wind direction at the same time each afternoon for one week and look for changes. She would also note the clouds, but she would not pretend that her small chart could replace an official weather forecast.

Her notebook was beginning to look like a map made of questions.$nala1$,
'[{"term":"direction","definition":"The way something points or moves, such as north, south, east or west."},{"term":"predict","definition":"To say what may happen in the future using available information."},{"term":"observation","definition":"A fact noticed directly at a particular time or place."}]'::jsonb),
  ('nala-and-the-wind-map',2,'Seven Arrows',
$nala2$For seven afternoons, Nala drew one arrow in her notebook.

She used the same open space and the same simple ribbon. Sometimes she recorded clouds as well. On Thursday the ribbon moved gently. On Friday it flicked quickly, and Nala wrote that the wind seemed stronger. She did not use the words always or never. Her notes described only what she could see.

At the end of the week, she placed the pages on the table. The arrows did not all point in the same direction. There were two afternoons when the wind came from the east, but the other observations were different.

Her younger cousin wanted to know which way the wind would blow next Monday.

“I cannot know from this small map,” Nala said. “I can say what we observed this week. A forecast needs more information and proper weather instruments.”

Mr Dube helped the class turn their notebooks into a wall chart. Each learner added a date, an arrow and a short note. They noticed that measurements became easier to compare when everyone used the same method.

Nala was proud of the chart, but she was more proud of the careful words beside it. The class had not made a perfect prediction. They had learned how to collect information, describe a pattern and admit what remained unknown.

That evening, the washing line moved in a new direction. Nala added no arrow to her school chart. It was outside the week’s investigation.

Instead she smiled and opened a fresh page.

Tomorrow, there would be another question.$nala2$,
'[{"term":"method","definition":"A planned way of carrying out an investigation or task."},{"term":"pattern","definition":"A repeated or noticeable arrangement in observations or results."},{"term":"forecast","definition":"An estimate of future weather made using observations, instruments and scientific models."}]'::jsonb)
) AS s(slug,chapter_number,title,body,glossary)
ON s.slug=b.slug
ON CONFLICT (book_id,chapter_number) DO NOTHING;

UPDATE public.studyspace_books b
SET status='in_review',updated_at=now()
WHERE b.id IN (SELECT id FROM _studyspace_seed_books)
  AND b.status='draft';

CREATE TEMP TABLE _studyspace_seed_chapters (
  slug text NOT NULL,
  chapter_number integer NOT NULL,
  id uuid NOT NULL,
  PRIMARY KEY(slug,chapter_number)
) ON COMMIT DROP;

INSERT INTO _studyspace_seed_chapters(slug,chapter_number,id)
SELECT b.slug,c.chapter_number,c.id
FROM _studyspace_seed_books b
JOIN public.studyspace_book_chapters c ON c.book_id=b.id;

WITH question_seed(
  slug,chapter_number,question_type,prompt,options,answer,accepted_answers,
  explanation,language,skill,difficulty,sort_order
) AS (
  VALUES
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
   'Thandeka explains what was learned, what remains unknown and why monitoring should continue.','English','theme','medium',1),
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
   'The story combines financial measures with responsibility to customers.','English','theme','medium',2),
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
   'The drum becomes a symbol of observation, preparation and cooperation.','English','theme','medium',2),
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
   'The story values careful language and does not overstate what a small class chart can predict.','English','vocabulary','hard',2)
),
new_questions AS (
  INSERT INTO public.studyspace_book_chapter_questions (
    chapter_id,question_type,prompt,options,language,skill,difficulty,sort_order,status,created_at,updated_at
  )
  SELECT c.id,s.question_type,s.prompt,s.options,s.language,s.skill,s.difficulty,s.sort_order,'draft',now(),now()
  FROM question_seed s
  JOIN _studyspace_seed_chapters c
    ON c.slug=s.slug AND c.chapter_number=s.chapter_number
  ON CONFLICT (chapter_id,sort_order) DO NOTHING
  RETURNING id,chapter_id,sort_order
)
INSERT INTO private.studyspace_book_question_answer_keys (
  question_id,answer_key,accepted_answers,explanation,updated_at
)
SELECT q.id,to_jsonb(s.answer),s.accepted_answers,s.explanation,now()
FROM question_seed s
JOIN _studyspace_seed_chapters c
  ON c.slug=s.slug AND c.chapter_number=s.chapter_number
JOIN public.studyspace_book_chapter_questions q
  ON q.chapter_id=c.id AND q.sort_order=s.sort_order
ON CONFLICT (question_id) DO UPDATE SET
  answer_key=excluded.answer_key,
  accepted_answers=excluded.accepted_answers,
  explanation=excluded.explanation,
  updated_at=now();

UPDATE public.studyspace_book_chapter_questions q
SET status='published',updated_at=now()
FROM _studyspace_seed_chapters c
WHERE q.chapter_id=c.id
  AND q.status='draft'
  AND EXISTS (
    SELECT 1 FROM private.studyspace_book_question_answer_keys k
    WHERE k.question_id=q.id
  );

COMMENT ON TABLE public.studyspace_books IS
'Original Study Space manuscripts. The first seeded English collection is in editorial review and is not visible to learners until approved and published.';
