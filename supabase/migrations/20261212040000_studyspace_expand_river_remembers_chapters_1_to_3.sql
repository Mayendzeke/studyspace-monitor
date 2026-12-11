-- Editorial expansion of the opening chapters of The River Remembers.
-- Preserve chapter IDs, order, manuscript status, and all learner progress.
-- This migration changes only the draft chapter text, word counts, and glossary.

update public.studyspace_book_chapters c
set
  body = $chapter1$The first thing Thandeka noticed was the colour.

Yesterday, the river below the footbridge had been clear enough for her to see pale stones resting on its bed. This morning it looked like tea stirred with too much milk. Brown water moved around the bend, carrying leaves and threads of grass. A branch had caught against the rocks, turning slowly whenever the current pushed it.

Thandeka stopped on the public path and looked upstream. The hills were still damp from the night’s rain. A thin stream crossed the slope and disappeared beneath the road. She wondered whether the water had brought soil with it.

“Perhaps the river is angry,” Sipho said when he joined her.

“Rivers do not get angry,” Thandeka replied, although she was not sure what had changed.

Sipho pointed at the branch. “It was not there yesterday.”

“That is something we can say,” she answered. “We saw it today. We do not yet know where it came from.”

At school, their science teacher, Mrs Dlamini, asked each learner to choose a question they could investigate. Thandeka had written, Why do rivers sometimes become muddy? Now the question seemed to be waiting for her. She showed Sipho the photograph she had taken from the footbridge. It showed the brown water, the branch and the stones that could no longer be seen.

At break they showed Mrs Dlamini. She studied the picture but did not tell them what had caused the colour.

“What have you observed?” she asked.

“The water is browner than yesterday,” said Thandeka.

“The stones are harder to see,” Sipho added. “And there is a branch near the bend.”

“And what have you concluded?”

Sipho thought for a moment. “We have not concluded anything yet.”

Mrs Dlamini smiled. “Good. An observation is what you notice. An explanation is an idea that must be tested. If you decide too quickly, you may stop looking for other explanations.”

She asked them to list possibilities. Rain might have washed soil into the river. A stream could have carried material from another part of the hillside. Work on nearby land might have disturbed the ground. The branch might have come from a tree farther upstream. Each idea was possible, but none had been proved.

Thandeka wrote the possibilities in her notebook and left a space beside each one for evidence. She did not want the class to choose the explanation that sounded most interesting. She wanted them to find out which ideas fitted what they could observe.

Mrs Dlamini also discussed safety. The learners must never taste river water, touch unknown waste or enter the river to collect anything. Water could look harmless and still contain things they could not see. Any samples needed for a classroom comparison would be collected, sealed and handled by a responsible adult. The class would continue using its normal safe water supply.

That afternoon, Thandeka returned to the footbridge with an adult family member. They stood at the public viewing point, away from the edge. She took another photograph from the same position and wrote down the date, time and weather. The water still looked brown, but the branch had moved a little farther downstream.

At home she opened a clean page and drew two boxes: What we know and What we still need to find out. Under the first she wrote: The water looks different after recent rain. Under the second she wrote: Where does the change begin? What might the rain have carried? Does the water look the same above and below the bend?

For the first time, the muddy river seemed less like a mystery that needed a quick answer and more like a question they could investigate carefully. Thandeka placed her pencil beside the notebook. Tomorrow she would ask the class to help her make a plan.$chapter1$,
  word_count = cardinality(regexp_split_to_array(trim(body), E'\\s+')),
  glossary = '[{"term":"observation","example":"The water looked cloudy.","definition":"Something noticed directly using the senses or a measuring tool."},{"term":"conclusion","example":"The class waited for more evidence before choosing an explanation.","definition":"A judgement reached after considering information and evidence."},{"term":"hypothesis","definition":"A possible explanation that can be investigated and tested."}]'::jsonb,
  updated_at = now()
from public.studyspace_books b
where c.book_id = b.id and b.slug = 'the-river-remembers' and b.status = 'draft' and c.chapter_number = 1;

update public.studyspace_book_chapters c
set
  body = $chapter2$On Saturday, Thandeka and Sipho met Mrs Dlamini and a group of adults at the footbridge. The weather had cleared, but the ground beside the path was still soft. Mrs Dlamini reminded everyone to stay behind the marked boundary and keep away from the riverbank.

The teacher had planned a simple comparison. An adult would collect small, sealed water samples from two approved places: one above the footbridge and one below the bend. The learners would observe from the path, record the time and take photographs from the same marked positions. They would not touch the samples or the equipment.

Before the adults began, Mrs Dlamini asked the class what would make the comparison fair.

“We should use the same kind of container,” said Zanele.

“And write down where each sample came from,” added Sipho.

Thandeka suggested recording the time as well. Rain could fall while they were working, or the river could change between observations. Mrs Dlamini wrote their suggestions on a clipboard and showed them the labels. Each container would carry a location, date and time so that the results could not be mixed up.

A simple turbidity tube, used by the teacher, helped the class compare how easily a dark line could be seen through the water. The sample from above the bridge was clearer. The one from below the bend was cloudier. The difference was interesting, but Mrs Dlamini warned them not to treat one comparison as a complete explanation.

“What does this tell us?” she asked.

“That the two samples looked different in the test,” Thandeka replied.

“Does it prove where the muddy material entered the river?”

“No,” said Sipho. “We would need to check more places and more times.”

Mrs Dlamini nodded. A measurement was useful only when people understood what it measured and what it could not prove. The tube helped compare cloudiness. It did not identify every substance in the water, and it could not show whether the water was safe to drink.

On the walk back to the classroom, Sipho looked towards the hillside. Narrow reddish lines crossed some of the bare patches. Other parts were covered with grass and low plants.

“Could the rain have carried soil down that slope?” he asked.

Mrs Dlamini pointed to the exposed ground. “When rain falls on bare soil, moving water can carry small particles downhill. The wearing away and movement of soil is called erosion.”

Thandeka wrote the new word in her notebook. She drew a simple hillside with arrows showing where rainwater might travel. She marked the grassy areas in green and the bare patches in brown. The drawing was not a survey map, she knew, but it helped her organise what they had seen.

At school, the class compared the photographs with one taken after the previous week’s storm. The newer picture showed more exposed soil than the earlier one. They discussed how rain could move loose material from a slope into a drain and then towards a stream. But they also listed other possibilities: a different stream might enter farther upstream, soil could come from another part of the catchment, or the river might carry material that had been disturbed elsewhere.

Zanele asked whether they should write that the hillside was the cause.

“Not yet,” Thandeka said. “We have seen bare soil, and we have a possible route for runoff. We have not proved that it explains all the cloudiness.”

The class decided to make a map showing the two observation points, the bend, the visible drainage channel and the bare patches they could see from approved public places. They would add dates to their photographs and compare the same locations after future rainfall.

Mrs Dlamini asked them to include a note about uncertainty. It was not a sign of failure to say that they needed more information. It was a way of keeping their investigation honest.

By the end of the lesson, the class had a possible explanation and a better method for checking it. They still needed more observations, and they needed to listen to people who knew the area well. Thandeka closed her notebook with a new understanding: a good question became stronger when the method for answering it became clearer.$chapter2$,
  word_count = cardinality(regexp_split_to_array(trim(body), E'\\s+')),
  glossary = '[{"term":"turbidity","definition":"The cloudiness of a liquid caused by tiny particles suspended in it."},{"term":"erosion","definition":"The wearing away and movement of soil or rock by water, wind or other forces."},{"term":"drainage","definition":"The movement or removal of excess water from an area."},{"term":"runoff","definition":"Water that flows over the land surface after rain or other input."}]'::jsonb,
  updated_at = now()
from public.studyspace_books b
where c.book_id = b.id and b.slug = 'the-river-remembers' and b.status = 'draft' and c.chapter_number = 2;

update public.studyspace_book_chapters c
set
  body = $chapter3$Mrs Dlamini invited the class to learn more about the hillside with a community guide. The visit was planned for a public path, and the learners travelled with adults. They stayed on the path and asked permission before taking photographs near anyone’s property.

The guide, Mr Mamba, had lived in the area for many years. He remembered that the hillside had once held thick grass. During recent work on the path, a section had been cleared. The grass had not yet grown back, and a temporary channel was partly filled with leaves and loose soil.

“Does that mean the workers caused the muddy water?” Sipho asked.

“We cannot say that,” Mr Mamba answered. “We know the ground is bare and the channel is blocked. We must separate what we have seen from what we suspect. We also need to understand what happened before and after the work.”

Thandeka liked that answer. It was fair, even though it did not give them a simple villain. She had begun to notice how quickly people could blame someone when they saw a problem. A careful investigation needed to be fair to the people involved as well as accurate about the environment.

The class made a more detailed sketch map. They marked the footbridge, the upper observation point, the lower bend and the drainage channel. They added arrows for the direction of the slope and places where rainwater might collect. Mr Mamba explained that the map was only a learning tool. It did not show every underground pipe or every route water might take during a storm.

Back in the classroom, Mrs Dlamini prepared a model to explore how ground cover could affect soil movement. She placed equal amounts of soil into two shallow trays and made the slopes as similar as possible. One tray held bare soil. The other had soil held together by grass roots. The learners predicted what might happen when the same measured amount of water was poured over each tray.

Zanele thought the bare tray would lose more soil. Sipho wondered whether the water would move faster across it. Thandeka predicted that the roots would help hold the covered soil together.

Mrs Dlamini poured water over the trays at the same rate. The water leaving the bare soil carried more visible particles. The tray with grass roots held together more firmly, although a little soil still moved. The class repeated the demonstration and compared what they collected.

“It is a model,” Mrs Dlamini explained. “It helps us understand one process, but it does not prove everything about the river. A real hillside is larger, has different soils and receives rain in different ways.”

The learners wrote down what the model showed and what it could not show. They could say that, under the conditions of their demonstration, ground cover reduced the amount of soil carried away. They could not claim that grass would prevent all erosion on every slope.

Thandeka added a note to the map: Possible erosion area — observe again after rain. She did not draw an arrow straight from the bare patch to the river because they had not confirmed that route. Instead, she used a dotted line and added a question mark.

Mr Mamba explained that the temporary channel needed attention, but any work had to be done by responsible adults with permission. A channel could carry water away from one place and send it somewhere else. Blocking it without understanding the flow could create flooding or damage. The learners would not enter the channel, move soil or attempt repairs.

The class planned to repeat its photographs after the next rainfall. They would compare the same viewing points, note the weather and record any visible changes on the slope from the public path. If the channel still appeared blocked or unsafe, the school would share the observation with the people responsible for maintaining it.

At the end of the visit, Thandeka looked back at the hillside. It was no longer just a background behind the river. It was part of a connected system of soil, plants, paths and moving water. To care for the river, they would need to understand the land around it—and to understand the land, they would need evidence gathered safely and patiently.$chapter3$,
  word_count = cardinality(regexp_split_to_array(trim(body), E'\\s+')),
  glossary = '[{"term":"model","definition":"A simplified representation used to explore or explain how something may work."},{"term":"root system","definition":"The network of roots that anchors a plant and absorbs water and nutrients."},{"term":"evidence","definition":"Information used to support or challenge an explanation."},{"term":"ground cover","definition":"Plants or other protective material covering soil and helping reduce erosion."}]'::jsonb,
  updated_at = now()
from public.studyspace_books b
where c.book_id = b.id and b.slug = 'the-river-remembers' and b.status = 'draft' and c.chapter_number = 3;

-- Guardrail: the manuscript remains a visible draft, not a publication.

-- Recalculate from the newly stored text (UPDATE expressions otherwise see old row values).
update public.studyspace_book_chapters c
set word_count = cardinality(regexp_split_to_array(trim(c.body), E'\\s+'))
from public.studyspace_books b
where c.book_id=b.id and b.slug='the-river-remembers' and b.status='draft' and c.chapter_number in (1,2,3);
