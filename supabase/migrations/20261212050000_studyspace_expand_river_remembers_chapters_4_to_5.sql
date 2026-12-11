-- Editorial expansion of chapters 4–5 of The River Remembers.
-- Keep the manuscript as a draft and preserve chapter identities and learner progress.

update public.studyspace_book_chapters c
set
  body = $chapter4$At the community meeting, Thandeka stood beside the map. Her hands felt cold, but she began with the facts. She had practised the explanation with Sipho, yet the adults gathered around the table made the moment feel more serious.

“We compared two places,” she said. “The sample below the bend was cloudier than the sample above it. We observed bare soil and a partly blocked drainage channel on the slope. Our classroom model showed that uncovered soil can wash away more easily under the conditions we tested.”

She paused and looked at the dotted line on the map. “We do not know whether this is the only cause. We want to keep observing.”

An older neighbour suggested clearing the channel. A farmer recommended planting grass along the exposed soil. A parent asked how they would know whether the work helped. Another resident wondered whether the channel had always carried water towards the bend or whether its route had changed.

The questions reminded Thandeka that the map was not a complete answer. It was a way to organise what people knew and identify what they still needed to check.

Mr Mamba explained that the channel was on land managed by the community group, but any work would need permission and a safe plan. The group agreed that responsible adults would inspect it first. If clearing was appropriate, adults with suitable equipment would do the work. The learners would not enter the channel, lift heavy objects or handle waste.

The group also discussed the exposed soil. The farmer explained that suitable ground cover could help protect the surface, but the best plants would depend on the local conditions. They agreed to ask someone with relevant experience before choosing what to plant. The school garden club could help care for an agreed patch after the adults had prepared it.

“How will we know if it is working?” the parent asked again.

Mrs Dlamini suggested keeping a record. The class could take photographs from the same safe viewing points after rainfall, note the weather and compare the appearance of the river. The teacher would keep any measurement equipment and explain the results. If the water remained unusually cloudy or there were signs of possible contamination, adults would contact the responsible local water or environmental office for advice and appropriate testing.

Nobody would announce that the river was safe to drink simply because it looked clearer. Mrs Dlamini explained that cloudiness was only one feature of water quality. Some hazards could not be seen, smelled or tasted.

Sipho drew a chart with columns for date, recent rainfall, upper-site appearance, lower-site appearance and notes. Thandeka added a separate column for the kind of evidence: photograph, visual observation or a measurement shared by the teacher. That would help readers understand what each entry meant.

The meeting continued with practical questions. Who would check the channel? Who would water the new plants? Where would the photographs be stored? Who should be told if the path became unsafe? The adults wrote down responsibilities and agreed to review the plan after the first inspection.

Thandeka listened as people offered different ideas. At first she had expected the meeting to produce one perfect solution. Instead, it produced several small tasks, each assigned to someone who could carry it out safely. The residents did not agree on every detail, but they agreed that no one should make changes to the drainage route without understanding where the water would go.

On the way home, Sipho looked at the chart. “Science is not only a thing inside a laboratory,” he said. “It is also how people make decisions together.”

Thandeka smiled. The meeting had not solved the mystery. It had made the next steps clearer. Their plan depended on permission, careful observation and honest records. That was more useful than a promise they could not yet keep.$chapter4$,
  glossary = '[{"term":"runoff","definition":"Water that flows over the land surface after rain or other input."},{"term":"ground cover","definition":"Plants or other protective material covering soil and helping reduce erosion."},{"term":"responsible","definition":"Acting carefully and considering the effects of your choices."},{"term":"contamination","definition":"The presence of a substance or organism that makes something unsafe or unsuitable."}]'::jsonb,
  updated_at = now()
from public.studyspace_books b
where c.book_id=b.id and b.slug='the-river-remembers' and b.status='draft' and c.chapter_number=4;

update public.studyspace_book_chapters c
set
  body = $chapter5$The next storm arrived two weeks later. Rain tapped the classroom windows during the morning lesson, and the learners wondered what they would find. They could hear water running along the gutters outside. Sipho watched the clouds and asked whether they should visit the river after school.

“Only if the adults confirm that the weather and path are safe,” Mrs Dlamini reminded him. “A good investigation never asks you to take an unnecessary risk.”

The class waited until the rain had passed and the responsible adults had checked the public path. When they reached the footbridge, the river was still brown. The current moved faster than it had on the earlier visit, and small pieces of leaves travelled around the bend. The learners stayed behind the marked boundary.

Thandeka took a photograph from the same position as before. She wrote down the time and described the weather. Sipho checked the map and confirmed that they were looking at the lower observation point. They did not try to compare the water by touching it or leaning over the bank.

The adults had already inspected the drainage channel and arranged for the safe work that had been agreed at the meeting. The loose material had been cleared by adults with permission. The garden club had helped plant suitable ground cover on the agreed patch, and the plants were being cared for. The learners could see the green strip from the public path, but they did not walk across it.

The photographs showed that the lower bend did not look as cloudy as it had after the earlier storm. That was encouraging, but Mrs Dlamini asked the class to be careful with their words.

“Can we say the work solved the problem?” Zanele asked.

“Not from one visit,” the teacher replied. “We can say what we observed today. To understand a change, we need repeated observations and, where appropriate, measurements.”

Over the next several weeks, the class continued its record. Some days the river looked clearer. After heavier rainfall, it still carried visible sediment. The teacher shared results from the turbidity tube when suitable adult-led comparisons had been made. The learners recorded those measurements separately from their visual descriptions.

At first, Sipho found the chart disappointing. He had hoped the river would become clear and stay that way. Instead, the entries showed a changing picture. Rainfall differed from one week to another. The river sometimes carried more material after a storm and less after a period of dry weather. The planted strip was growing, but a few seedlings had not survived.

Thandeka helped him compare the dates. “If we only write down the days when the water looks clear, we would leave out part of the story,” she said. “We have to record the cloudy days too.”

Mrs Dlamini showed them how to make a fair comparison. They used the same observation points, included the date and recent weather, and avoided treating photographs taken in different light as exact measurements. They also noted when an observation could not be made safely. A missing entry was better than a dangerous visit or a guessed result.

The class learned that cloudiness often increased after strong rain and then reduced as particles settled or moved downstream. Their record was more useful than a single guess because it showed change over time. Still, the observations did not identify every source of sediment, and they did not test whether the water was safe.

At the end of the month, the community group met again. Mr Mamba reported that the channel remained open, although it would need checking after future storms. The planted strip had begun to cover more of the exposed ground, but it needed continued care. The group agreed to keep the arrangement under review and to ask the responsible office for advice if the drainage route changed or a new hazard appeared.

At school, Thandeka presented the map and chart. She explained what had been observed, what work had been completed by adults and what remained uncertain. She did not say that the river was perfect. She said that the community had identified a place where soil was exposed, taken steps to protect the slope and made a plan to keep watching.

Sipho had added one final line to the chart: Questions we still have.

There were several. Did the planted area remain healthy through the dry season? Would the channel carry water safely during a much heavier storm? Were there other places in the catchment where soil could reach the river? What further measurements would the responsible officers recommend?

Thandeka understood that a good investigation did not have to end with every mystery solved. It had to be honest about what was known, careful about what was uncertain and useful enough to guide the next step.

On the walk home, the river moved beneath the bridge. It carried leaves, reflections and the colours of the sky. It also carried the memory of every choice made along its banks.

Thandeka opened her notebook and wrote one final sentence for the page:

A river remembers what a community does beside it.$chapter5$,
  updated_at=now()
from public.studyspace_books b
where c.book_id=b.id and b.slug='the-river-remembers' and b.status='draft' and c.chapter_number=5;

update public.studyspace_book_chapters c
set word_count=cardinality(regexp_split_to_array(trim(c.body), E'\\s+'))
from public.studyspace_books b
where c.book_id=b.id and b.slug='the-river-remembers' and b.status='draft' and c.chapter_number in (4,5);
