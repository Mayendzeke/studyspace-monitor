-- Chapter eight broadens the River Remembers investigation to the wider catchment.
-- Draft content only; publication status and existing learner data remain unchanged.
insert into public.studyspace_book_chapters (
  book_id, chapter_number, title, body, word_count, glossary, version, created_at, updated_at
)
select
  b.id,
  8,
  'The Map of Many Streams',
  $chapter8$The map on the classroom wall had begun to look crowded. Blue lines showed the river and its smaller streams. Brown marks showed the places where the class had seen exposed soil. Green patches marked the planted area, and small symbols showed the two safe observation points. Thandeka had added dates beside the photographs, but the map still left one important question unanswered.

Where did the water come from before it reached the bend?

Mrs Dlamini invited the class to study the wider catchment. She explained that a river was connected to the land around it. Rain falling on a roof, road, field or hillside could travel in different ways before reaching a stream. Some water soaked into the ground. Some flowed over the surface. Some entered drains and channels. The route depended on the slope, soil, vegetation and built surfaces.

Sipho looked at the map. “We have been watching the place where the water changes colour, but we have not followed all the routes that lead to it.”

“Exactly,” said their teacher. “A map helps us ask where to investigate. It does not give us permission to enter private land, climb unstable slopes or walk through drains. Any field visit must be planned with adults and the landowners or authorities responsible.”

The class divided into small teams. Each team received a copy of the public map and a set of questions. They would use information from the school, the environmental officer and safe places they were already allowed to visit. They would not go searching along the river by themselves.

Thandeka and Sipho worked on the northern side of the map. They noticed a shallow channel that carried rainwater from the road towards a grassy area. On the map it looked like a simple line, but the photographs showed that it passed several gardens and a compacted footpath. They marked it as a route to ask about, not as a proven source of the muddy water.

Zanele's team studied the school grounds. They found that the roof gutters directed rainwater into a tank, while an overflow pipe led towards a planted patch. The learners asked the caretaker how the system worked. He explained that the tank reduced the amount of water flowing away during ordinary showers, but it could overflow during heavy rain. The class added the information to the map and noted that the caretaker, not the learners, was responsible for checking the pipes and fittings.

At their next meeting, the environmental officer examined the new map. She was pleased that the class had separated observations from questions. She pointed to the northern channel and asked what evidence they had about its condition.

“We have a photograph taken from the public path,” Thandeka said. “We can see the channel, but we do not know where all the water goes after it passes the gardens.”

“And do you know whether it carries sediment into the river?”

“No. We need more information.”

The officer nodded. “That is the right answer. A possible pathway is not proof of a source. You would need observations at suitable points, repeated at different times, and measurements collected safely by trained people.”

She explained that the responsible team could compare the condition of several drainage routes after rainfall. They could look for exposed soil, erosion, blockages and places where runoff slowed down. They would also need to consider other explanations. A muddy river might receive sediment from more than one location, and the amount could change with the strength and duration of rainfall.

The class used a tray of soil, a small model slope and two different surface covers to explore the idea. One tray had bare soil. The other had a layer of grass and leaf litter. Mrs Dlamini poured the same measured amount of water over each tray while the learners watched from their desks. The water leaving the bare tray carried more visible soil. The covered tray held more of the soil in place.

Sipho wanted to write that grass always stopped erosion. Zanele reminded him that the model was small and could not represent every hillside, soil type or storm. They recorded what they had observed in the trays and wrote a separate note about the limits of the experiment.

Their science teacher helped them improve the investigation. They used equal amounts of soil, kept the slope similar and poured water at the same rate. They repeated the demonstration and compared the water collected at the bottom. The results were not identical every time, but the pattern was consistent enough to support a careful conclusion: ground cover can reduce the movement of soil under the conditions tested.

The class added a new page to the notebook titled What a model can and cannot tell us. They wrote that a model could help explain a process, but it could not prove what was happening at every place in the real catchment. They would need field evidence to understand the river.

A few days later, Mr Mamba brought an update from the community group. The group had met with the relevant local representatives and requested advice about the roadside channel. No construction had been approved, and no one had been asked to dig or clear it. The first step was to understand who maintained the route and whether the blockage reported in the photographs was still present.

The learners discussed why that mattered. A channel could carry water away from one place but increase flow somewhere else. Removing plants or changing the shape of a drain without proper assessment might create a new problem. The class agreed that the school should share its map and observations, then leave decisions about drainage work to the responsible people.

Thandeka prepared a short legend for the map. A solid blue line meant a watercourse shown on the public map. A dotted line meant a possible runoff route that needed confirmation. A green patch meant ground cover the class had observed. A question mark meant that more information was required. She added the date of the latest update so that nobody would mistake the map for a permanent record.

At assembly, Sipho explained the difference between a source, a pathway and a place where sediment was observed. He used the example of the northern channel. The class had seen a channel and knew that rainwater travelled through it, but they had not proved that it was responsible for the colour at the bend. He said that careful language protected people from unfair blame and helped investigators decide what to check.

A younger learner asked whether the class could put a fence around the whole river to keep people away. Mrs Dlamini explained that a fence was not a simple answer. Public access, flood movement, maintenance and local rules all needed consideration. The school could remind learners to stay away from unsafe banks and follow adult instructions, but any permanent barrier would need assessment and approval.

Before the term ended, the environmental officer sent the school a revised catchment map with additional public information. She marked several routes for the responsible team to review. The class compared it with their own map and found that their questions had become more specific. They had not solved every part of the mystery, but they had helped organise information that could guide further work.

Thandeka placed the revised map beside the first photograph in the notebook. The first picture showed brown water and a worried group of learners. The new map showed a much larger story: hills, roofs, paths, gardens, drains, grass and streams connected by rainfall.

“We started by asking why the river looked different,” Sipho said.

“And now?” Zanele asked.

“Now we know that one place can be connected to many others.”

Thandeka wrote that sentence beneath the map. She added that the next step was not to guess, but to keep collecting reliable information with the people responsible for the catchment. The river was still carrying water past the bend, and the class still had questions. Their map did not close the investigation. It showed them where careful questions could lead next.$chapter8$,
  1354,
  '[{"term":"catchment","definition":"An area of land where rainfall drains towards a shared stream, river or other water body."},{"term":"pathway","definition":"A route along which water or material can travel."},{"term":"model","definition":"A simplified representation used to explore or explain a real process."}]'::jsonb,
  1,
  now(),
  now()
from public.studyspace_books b
where b.slug = 'the-river-remembers'
on conflict (book_id, chapter_number) do nothing;
