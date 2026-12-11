-- Chapter seven continues the River Remembers investigation into the next rainy season.
-- Draft content only: no publication state, existing chapter, question, answer key,
-- or learner reading record is modified.
insert into public.studyspace_book_chapters (
  book_id, chapter_number, title, body, word_count, glossary, version, created_at, updated_at
)
select
  b.id,
  7,
  'What Happens After the Rain?',
  $chapter7$The first storm of the new rainy season arrived on a Thursday afternoon. By the time the clouds moved beyond the hills, the school yard smelled of wet earth and the gutters were running. Thandeka stood beneath the classroom veranda with Sipho, watching the rainwater travel towards the garden.

“Tomorrow we should go straight to the river,” Sipho said.

Mrs Dlamini, who had heard him, shook her head. “We will not visit a swollen river. Our safety plan comes before our curiosity. We can begin with the rainfall record and wait until the responsible adults confirm that the observation points are safe.”

Sipho looked disappointed, but he nodded. The notebook had taught him that a good investigation did not require a risky shortcut.

The following morning, the class checked the rain gauge that the teacher had installed in a secure, open place. Mrs Dlamini recorded the reading and added the time. The learners copied the figure into their charts, noting that a single gauge could not describe every shower across the whole catchment.

They reviewed their observation plan. The class would not approach the river during heavy rain, flooding or unsafe conditions. They would use the established viewing places only when an adult had checked them. The teacher would handle any equipment and samples. If the route was unsafe, the class would work with photographs, rainfall records and other information collected by responsible adults.

A week passed before Mrs Dlamini said the upper path was suitable for a short supervised visit. The river was still moving quickly, so the class stayed well back from the bank. They did not cross barriers or step onto slippery ground. From the approved viewing point, they could see that the water carried a brown colour that had not been present during the dry spell.

Thandeka opened the chart. “Visual appearance: brown and cloudy,” she read aloud. “Rainfall: recorded yesterday. Instrument reading: not taken today.”

Sipho checked the date twice. “We should not write that the hill caused all of this,” he said. “We have not checked every place where the water enters the river.”

Mrs Dlamini smiled. “That is a much stronger scientific statement than a guess.”

Back at school, the learners placed the new entry beside their earlier observations. The pattern was becoming clearer: after some periods of rainfall, the river looked cloudier. But the notebook also showed that not every rainy day produced the same appearance. The amount of rain, the condition of the ground and the places where water flowed all mattered.

Their environmental officer returned for a second discussion. She brought a simple map showing the wider catchment and explained how runoff could travel from several directions. Some areas had grass and trees that helped protect the soil. Other places had exposed ground, compacted paths or drainage channels that moved water quickly.

“Your hillside project is one part of a larger picture,” she said. “It is useful to improve a place you understand, but you must not claim that one small project controls the whole river.”

Zanele asked whether the planted strip had worked. The officer replied that the class had evidence that the plants were growing and that the soil surface was more covered than before. To know whether this reduced the amount of sediment reaching the river, the responsible team would need repeated observations and suitable measurements over time.

The class added two columns to its project board: what changed at the site and what we still need to measure. Under the first, they listed the plants that had survived, the repaired channel and the new signs that reminded people not to leave loose soil near the drain. Under the second, they listed soil movement after storms, the condition of the channel and observations from the river points.

Mr Mamba visited with photographs taken by the adult community group after the storm. One showed a small section where water had cut a narrow groove through bare soil beyond the school planting area. Another showed leaves and litter gathered at a roadside drain. The pictures helped the learners understand why the wider catchment mattered.

The class did not identify the people responsible for the litter. Instead, they planned a general awareness notice about keeping drains clear and placing waste in the proper collection points. The school would ask the municipality and community representatives about any work that required equipment or access to public drainage infrastructure.

Thandeka drafted the notice with Sipho. They avoided dramatic claims. It said that rain can carry loose soil and litter into streams, that blocked drains can cause local flooding, and that residents should report dangerous blockages to the appropriate adults or authorities. It did not say that the river was poisoned or that a particular household had caused the problem.

At the next meeting, one learner suggested measuring the river by filling bottles from the bank. Mrs Dlamini stopped the idea immediately. The river could be unsafe, and the bank was not a place for children to collect samples. Any sampling would be planned and carried out by trained adults using the correct procedure. The learners could study the results that were safely shared with the school.

Sipho added a sentence to the safety page: We observe from approved places; we do not enter or handle river water. He placed a star beside it so that every new member of the project team would see it.

As the weeks continued, the class compared their records. They learned that a fair comparison needed similar observation points, clear dates and honest notes about what had not been measured. They also learned that one observation could be unusual. A longer series would help them recognise patterns more reliably.

Near the end of the term, the environmental officer sent the school a short update. The community group had requested a wider assessment of the drainage route. The request did not guarantee immediate work, but it meant the observations had been passed to people responsible for considering the next steps.

Thandeka read the message twice. “We did not fix the whole river,” she said.

“No,” Sipho replied. “But we made our evidence useful to the people who can investigate further.”

They opened the notebook to the page titled The next rainy season. Beneath it, Thandeka wrote a new heading: What happens after the rain?

There were now several entries, each with a date and a note about the conditions. The chart did not prove that every improvement had worked. It showed where the class had observed change, where more information was needed and which questions belonged to trained adults and the responsible authorities.

On the last afternoon before the holidays, Mrs Dlamini asked each learner to name one thing they had changed their mind about.

Sipho said he had once thought a quick answer was the same as a good answer. Zanele said she had learned that planting was not a single-day solution; young plants needed care and time. Thandeka said she had learned to leave space in a report for what was not yet known.

She closed the notebook, but did not put it away. The next season would bring more rain, more observations and perhaps new questions. Their promise was not that the river would never turn brown again. It was that they would keep their records honestly, protect one another’s safety and share what they learned with the people who could act.

Outside, the last clouds drifted over the hills. The river continued on its course, carrying the story of the land through which it flowed. This time, the learners knew how to listen without pretending they already understood every word.$chapter7$,
  1304,
  '[{"term":"runoff","definition":"Water from rain or other sources that flows over the land surface."},{"term":"sediment","definition":"Particles of soil, sand or other material carried by water and deposited elsewhere."},{"term":"monitoring","definition":"Repeated observation or measurement used to understand changes over time."}]'::jsonb,
  1,
  now(),
  now()
from public.studyspace_books b
where b.slug = 'the-river-remembers'
on conflict (book_id, chapter_number) do nothing;
