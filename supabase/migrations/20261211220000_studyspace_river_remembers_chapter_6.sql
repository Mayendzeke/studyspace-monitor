-- Continue the original River Remembers manuscript without changing its
-- publication state, existing chapters, questions, answer keys, or reader data.
-- The new chapter is deliberately added as draft content only.

insert into public.studyspace_book_chapters (
  book_id,
  chapter_number,
  title,
  body,
  word_count,
  glossary,
  version,
  created_at,
  updated_at
)
select
  b.id,
  6,
  'The Measure of a Promise',
  $chapter6$The notebook had become thicker by the time the school term reached its final month. Thandeka had added photographs, rainfall notes, sketches of the hillside and a chart that showed how the river changed after storms. The last page still held the questions the class had not answered.

One question appeared in several different handwritings: How will we know whether our work is helping?

Mrs Dlamini wrote the question on the board. “We have taken action,” she said. “Now we need to decide what evidence would help us judge the result. What should we measure?”

Sipho suggested taking another photograph. Thandeka agreed, but added that a photograph could be misleading if they stood in a different place or took it in different light. Their teacher asked the class to improve the method before collecting more information.

They returned to the map. The two river observation points were marked with small circles: one above the footbridge and one below the bend. The class decided to keep the same safe viewing positions and to record the date, time, recent rainfall and general appearance of the water. They would not compare photographs taken from different angles as if they were identical measurements.

The turbidity tube would remain with Mrs Dlamini. Only she or another trained adult would handle the sealed samples and equipment. The learners would record the results the teacher shared with them. Nobody would touch the river, taste its water or collect anything from the bank.

“Could we write that the river is clean if the tube shows clearer water?” Zanele asked.

“No,” Mrs Dlamini replied. “A turbidity reading tells us about cloudiness. It does not test every possible danger. Water can look clear and still contain harmful substances or organisms.”

Thandeka added a note beneath the chart: Clear-looking is not the same as safe to drink. She underlined it once, carefully.

The class then reviewed the work completed on the hillside. The community group had cleared the blocked channel with permission and adult supervision. The garden club had planted grass and other suitable ground cover on the agreed patch. The learners had not been asked to do heavy work. Their contribution had been to keep the observation chart, prepare the map and share what they had learned.

Mr Mamba visited the classroom with an update. The planted area was beginning to hold together, although some seedlings had struggled in the dry days. The group would need to water them carefully and replace only the plants that did not survive. He reminded the learners that one small planted strip could not control every source of sediment in a large catchment.

That afternoon, Thandeka and Sipho compared the latest photographs with the earlier ones. The lower bend looked less cloudy on the day they visited, but the river had not been tested after a major storm. They wrote down the difference without turning it into a promise.

At home, Thandeka explained the project to her younger brother. He listened, then asked why the adults did not simply build a wall beside the river to stop soil from entering.

“Because water needs room to move,” she said. “A wall in the wrong place could make flooding worse or push the problem somewhere else.”

She had learned that a solution had to fit the place. The class could suggest ideas, but people with the right experience and responsibility needed to assess any work that changed the riverbank or drainage system.

The following week, Mrs Dlamini arranged a discussion with a local environmental officer who had agreed to speak to the school. The visitor did not promise to solve the problem in one visit. She asked to see the learners’ map, their dates and the notes about rainfall.

Thandeka showed her the two observation points and explained why the class had kept them consistent. Sipho described the soil-tray model and its limits. Zanele explained the planting plan and the care needed while the grass became established.

The officer praised the careful records but asked them to make one improvement. “When you write that the water was cloudy, say how you decided that. Was it a visual description, a comparison through the tube, or a laboratory result? Those are different kinds of evidence.”

The learners looked at their chart. Some entries said only cloudy. Others included a note that the teacher had used the turbidity tube. They agreed to make the descriptions clearer. From then on, the chart would have separate columns for visual appearance and any measurement the teacher provided.

The visitor also explained that the responsible authorities would need to consider the whole drainage area, not only the place beside the footbridge. Rain could carry soil from roads, gardens, building sites and other exposed ground. The class should not blame a household, farmer or worker without evidence.

Thandeka remembered the first day, when Sipho had said that perhaps the river was angry. It seemed a long time ago. They had moved from a quick explanation to a set of questions, from questions to observations, and from observations to a careful community plan.

Before leaving, the officer suggested that the school keep its records for the next rainy season. A longer record could help show whether the changes continued to make a difference. She also reminded the class that reports about unsafe water should go to the appropriate adults and authorities, not spread as rumours.

The learners added a new section to their notebook: What we can say, and what we cannot say.

Under the first heading they wrote that the lower observation point had sometimes looked cloudier after rainfall. They wrote that bare soil and a blocked channel had been observed on the hillside. They recorded that the community had taken steps to improve the channel and protect a patch of exposed ground.

Under the second heading they wrote that they could not identify every source of sediment, prove that the river was safe, or know whether the improvements would last without continued monitoring.

At the next assembly, Thandeka presented the updated chart. She spoke more slowly than she had at the first meeting, because she understood how easily a confident sentence could become a claim that the evidence did not support.

“We have not finished caring for the river,” she told the school. “We have learned how to ask better questions and how to check whether our actions are helping. We need to keep observing, and we need adults and the responsible offices to help with work that requires special knowledge.”

After the assembly, a younger learner asked whether the river would ever become clear again.

“Sometimes it may be clear, and after heavy rain it may become cloudy,” Thandeka answered. “The important thing is to understand why, look after the land and never guess that water is safe.”

She returned to the classroom and opened the notebook to a fresh page. At the top she wrote: The next rainy season.

There was space beneath the heading for dates, careful measurements and questions that had not yet been asked. The river had not given them a final answer. It had given them a reason to keep learning together.$chapter6$,
  1195,
  '[{"term":"turbidity","definition":"A measure of how cloudy water is because of suspended particles."},{"term":"catchment","definition":"An area of land where rainfall drains towards a shared stream, river or other water body."},{"term":"evidence","definition":"Information used to support or assess a conclusion."}]'::jsonb,
  1,
  now(),
  now()
from public.studyspace_books b
where b.slug = 'the-river-remembers'
on conflict (book_id, chapter_number) do nothing;
