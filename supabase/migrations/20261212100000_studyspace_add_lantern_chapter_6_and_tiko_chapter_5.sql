-- Add the next chapters to the two existing Reading Room draft manuscripts.
-- Insert-only and idempotent; preserve existing content, progress and draft status.
insert into public.studyspace_book_chapters
  (book_id, chapter_number, title, body, word_count, glossary, version, created_at, updated_at)
select b.id, 6, 'The Numbers at Closing',
$body$The market had been busy, and Lindiwe was pleased that nearly every lantern had found a buyer. She put the cash envelope beside her ledger and began to count. This time, she did not stop when the total matched her sales page. She wanted to understand what the whole market day had really earned.

Her aunt placed a clean sheet of paper beside the notebook. “A sales total is only the beginning,” she said. “Let us separate the money that came in from the costs that went out.”

Lindiwe copied the sales for the day into the first line. She called this revenue: the amount earned from selling the lanterns before costs were deducted. Then she listed the cost of the jars, lights, labels, string and packaging used for the lanterns sold. These were the direct costs of the products.

She subtracted those direct costs from revenue. Her aunt explained that the amount left was the gross profit. It showed what remained from sales after the cost of the products themselves had been considered. It was not yet the final amount the small business had earned.

Next, Lindiwe listed the other expenses for the market day. There was the table fee, transport and a small amount paid for printed labels. She checked each figure against a receipt or a note in her ledger. If she could not find evidence for a figure, she marked it as an estimate rather than pretending it was exact.

She subtracted the expenses from gross profit. The result was the net profit for the period, before any other obligations that might apply to the business. Her aunt reminded her that a simple classroom exercise was not a substitute for proper accounting or local tax guidance. As the business grew, Lindiwe would need to ask a qualified person which records and requirements applied.

Lindiwe looked at the result. It was smaller than the cash in the envelope. She frowned. “But I have more money here than the profit figure.”

Her aunt smiled. “Cash and profit answer different questions. Some cash may have come from an earlier day. Some money may be set aside for the next batch. And a sale made on credit could count as revenue even before the cash arrives.”

They drew two small boxes in the notebook. One was labelled cash movement and the other profit calculation. Lindiwe wrote the cash received and paid in the first box. In the second, she recorded revenue and the costs connected with the period. The two records were related, but they were not identical.

She also recorded the money she had kept aside to replace materials. That money had not disappeared; it was still part of the business resources. She did not count it as new profit simply because it remained in the envelope. Her aunt showed her how to write a note explaining why the reserve was being kept.

At school, Lindiwe used a made-up set of figures to show the class how the calculation worked. She wrote the headings on the board: revenue, direct costs, gross profit, other expenses and net profit. The learners checked the subtraction in pairs. One group noticed that Lindiwe had included the market fee twice. She thanked them and corrected the example with a note beside the changed figure.

Her teacher asked why the correction mattered. Lindiwe answered that a neat table could still be wrong if the information was entered twice. The class agreed that records should be checked, not simply made to look tidy.

Before closing her ledger, Lindiwe wrote three questions for the next market: Did the selling price cover the full cost? Were any expenses missing? Did the cash received match the cash record? She added a fourth question: What should remain in the business so it can continue?

The figures no longer felt like a pile of coins to count at the end of the day. They told a story about decisions, costs and the work still to come. Lindiwe closed the notebook carefully. She knew that a business could not grow on guesswork, and that honest records were part of treating customers and helpers fairly.$body$,
cardinality(regexp_split_to_array(trim($body$The market had been busy, and Lindiwe was pleased that nearly every lantern had found a buyer. She put the cash envelope beside her ledger and began to count. This time, she did not stop when the total matched her sales page. She wanted to understand what the whole market day had really earned.

Her aunt placed a clean sheet of paper beside the notebook. “A sales total is only the beginning,” she said. “Let us separate the money that came in from the costs that went out.”

Lindiwe copied the sales for the day into the first line. She called this revenue: the amount earned from selling the lanterns before costs were deducted. Then she listed the cost of the jars, lights, labels, string and packaging used for the lanterns sold. These were the direct costs of the products.

She subtracted those direct costs from revenue. Her aunt explained that the amount left was the gross profit. It showed what remained from sales after the cost of the products themselves had been considered. It was not yet the final amount the small business had earned.

Next, Lindiwe listed the other expenses for the market day. There was the table fee, transport and a small amount paid for printed labels. She checked each figure against a receipt or a note in her ledger. If she could not find evidence for a figure, she marked it as an estimate rather than pretending it was exact.

She subtracted the expenses from gross profit. The result was the net profit for the period, before any other obligations that might apply to the business. Her aunt reminded her that a simple classroom exercise was not a substitute for proper accounting or local tax guidance. As the business grew, Lindiwe would need to ask a qualified person which records and requirements applied.

Lindiwe looked at the result. It was smaller than the cash in the envelope. She frowned. “But I have more money here than the profit figure.”

Her aunt smiled. “Cash and profit answer different questions. Some cash may have come from an earlier day. Some money may be set aside for the next batch. And a sale made on credit could count as revenue even before the cash arrives.”

They drew two small boxes in the notebook. One was labelled cash movement and the other profit calculation. Lindiwe wrote the cash received and paid in the first box. In the second, she recorded revenue and the costs connected with the period. The two records were related, but they were not identical.

She also recorded the money she had kept aside to replace materials. That money had not disappeared; it was still part of the business resources. She did not count it as new profit simply because it remained in the envelope. Her aunt showed her how to write a note explaining why the reserve was being kept.

At school, Lindiwe used a made-up set of figures to show the class how the calculation worked. She wrote the headings on the board: revenue, direct costs, gross profit, other expenses and net profit. The learners checked the subtraction in pairs. One group noticed that Lindiwe had included the market fee twice. She thanked them and corrected the example with a note beside the changed figure.

Her teacher asked why the correction mattered. Lindiwe answered that a neat table could still be wrong if the information was entered twice. The class agreed that records should be checked, not simply made to look tidy.

Before closing her ledger, Lindiwe wrote three questions for the next market: Did the selling price cover the full cost? Were any expenses missing? Did the cash received match the cash record? She added a fourth question: What should remain in the business so it can continue?

The figures no longer felt like a pile of coins to count at the end of the day. They told a story about decisions, costs and the work still to come. Lindiwe closed the notebook carefully. She knew that a business could not grow on guesswork, and that honest records were part of treating customers and helpers fairly.$body$), E'\\s+')),
'[
  {"term":"revenue","definition":"Money earned from selling goods or services before costs are deducted."},
  {"term":"direct costs","definition":"Costs directly connected with making or buying the products sold."},
  {"term":"gross profit","definition":"Revenue minus the direct costs of the products sold."},
  {"term":"net profit","definition":"The amount left after relevant expenses are deducted from gross profit."},
  {"term":"cash flow","definition":"The movement of money into and out of a business over time."}
]'::jsonb, 1, now(), now()
from public.studyspace_books b
where b.status = 'draft' and b.slug = 'the-lantern-ledger'
  and not exists (select 1 from public.studyspace_book_chapters c where c.book_id=b.id and c.chapter_number=6);

insert into public.studyspace_book_chapters
  (book_id, chapter_number, title, body, word_count, glossary, version, created_at, updated_at)
select b.id, 5, 'The Soil’s Slow Journey',
$body$After the first strong shower of the season, Tiko noticed that the path beside the garden had changed. A thin line of soil had washed across the lower edge, and a small patch near the bean bed looked bare. He wanted to know where the soil had gone.

Gogo Mkhonta asked the class to observe from the safe school path. The ground was slippery, so nobody walked down the slope. They looked at the garden from a distance and drew what they could see. The teacher explained that moving water can carry loose soil downhill. This process is called soil erosion.

Tiko thought the rain had simply taken all the soil away. Zanele noticed that some soil had collected near the edge of the path. Their teacher said that water can carry particles and deposit them when it slows down. The place where soil collects may be different from the place where it began moving.

The class made a simple model in a tray during a supervised lesson. The teacher placed soil in two shallow sections. One section was left bare. The other was covered with a thin layer of dry leaves and small pieces of plant material. The children did not handle tools or pour water themselves; the teacher controlled the demonstration and kept the work area tidy.

A small amount of water was gently poured over both sections. The bare soil moved more easily, while the covered section held more of its surface in place. Gogo Mkhonta explained that plant cover and mulch can reduce the force of raindrops on soil and slow some surface runoff. The model showed one possible effect, but it did not prove exactly what had happened in the school garden.

The class discussed other things that could affect erosion. A steep slope may allow water to move faster. Soil type, the amount of rain, plant roots and the way land is managed can also matter. They could not identify the cause of every patch of bare ground from one observation.

Tiko asked whether they should build a wall across the slope. Gogo Mkhonta said that changing drainage or building a barrier without advice could create a new problem. The school would ask the grounds caretaker and an agricultural adviser to inspect the area before making changes. Learners would not dig channels, move heavy stones or work on the slippery slope.

The adviser visited later in the week. From the safe path, she pointed out how the garden beds followed the shape of the land. She introduced the idea of contour lines: imaginary lines joining places at the same height on a slope. In some settings, farmers plan rows or barriers along contours to slow the movement of water. The correct method depends on the land, soil and local conditions, so it should be planned by people with the right knowledge.

The class drew contour lines on a paper map of an imaginary hillside. They used a ruler to connect points with the same height. Tiko saw that the lines crossed the slope rather than running straight downhill. The exercise helped him understand why the direction of a row can influence the way water moves.

The adviser also explained that keeping living plants, roots and suitable ground cover can help protect soil. The class could continue its small garden work under teacher supervision. They could spread approved mulch around plants, keep paths clear and record where water collected after rain. They would not collect unknown material or apply chemicals.

For the next two weeks, the class used the same safe viewing point after rainfall. They recorded the date, whether the rain had been light or heavy according to the official weather report, and what changes they could see. They did not try to measure the amount of soil that had moved. Their notes described visible conditions only.

One afternoon, Tiko compared two drawings. The first showed bare soil near the garden edge. The second showed the area after the caretaker had improved the ground cover. He wrote that less loose soil was visible in the later drawing, but he did not claim that the change was caused by one action alone. Other conditions, including the amount of rain, might have been different.

Gogo Mkhonta praised the careful sentence. “A good observation tells us what we saw. A good explanation also tells us what we still need to check.”

Tiko added a new page to the garden notebook. It showed the tray model, the contour map and the two dated observations. At the bottom he wrote: Protect the soil, watch where water travels, and ask for expert help before changing a slope.

The old rain drum tapped softly when the breeze crossed the yard. Tiko listened, then looked at the garden. The sound could not tell him how much rain would fall, but the class had learned how to prepare, observe and care for the land safely.$body$,
cardinality(regexp_split_to_array(trim($body$After the first strong shower of the season, Tiko noticed that the path beside the garden had changed. A thin line of soil had washed across the lower edge, and a small patch near the bean bed looked bare. He wanted to know where the soil had gone.

Gogo Mkhonta asked the class to observe from the safe school path. The ground was slippery, so nobody walked down the slope. They looked at the garden from a distance and drew what they could see. The teacher explained that moving water can carry loose soil downhill. This process is called soil erosion.

Tiko thought the rain had simply taken all the soil away. Zanele noticed that some soil had collected near the edge of the path. Their teacher said that water can carry particles and deposit them when it slows down. The place where soil collects may be different from the place where it began moving.

The class made a simple model in a tray during a supervised lesson. The teacher placed soil in two shallow sections. One section was left bare. The other was covered with a thin layer of dry leaves and small pieces of plant material. The children did not handle tools or pour water themselves; the teacher controlled the demonstration and kept the work area tidy.

A small amount of water was gently poured over both sections. The bare soil moved more easily, while the covered section held more of its surface in place. Gogo Mkhonta explained that plant cover and mulch can reduce the force of raindrops on soil and slow some surface runoff. The model showed one possible effect, but it did not prove exactly what had happened in the school garden.

The class discussed other things that could affect erosion. A steep slope may allow water to move faster. Soil type, the amount of rain, plant roots and the way land is managed can also matter. They could not identify the cause of every patch of bare ground from one observation.

Tiko asked whether they should build a wall across the slope. Gogo Mkhonta said that changing drainage or building a barrier without advice could create a new problem. The school would ask the grounds caretaker and an agricultural adviser to inspect the area before making changes. Learners would not dig channels, move heavy stones or work on the slippery slope.

The adviser visited later in the week. From the safe path, she pointed out how the garden beds followed the shape of the land. She introduced the idea of contour lines: imaginary lines joining places at the same height on a slope. In some settings, farmers plan rows or barriers along contours to slow the movement of water. The correct method depends on the land, soil and local conditions, so it should be planned by people with the right knowledge.

The class drew contour lines on a paper map of an imaginary hillside. They used a ruler to connect points with the same height. Tiko saw that the lines crossed the slope rather than running straight downhill. The exercise helped him understand why the direction of a row can influence the way water moves.

The adviser also explained that keeping living plants, roots and suitable ground cover can help protect soil. The class could continue its small garden work under teacher supervision. They could spread approved mulch around plants, keep paths clear and record where water collected after rain. They would not collect unknown material or apply chemicals.

For the next two weeks, the class used the same safe viewing point after rainfall. They recorded the date, whether the rain had been light or heavy according to the official weather report, and what changes they could see. They did not try to measure the amount of soil that had moved. Their notes described visible conditions only.

One afternoon, Tiko compared two drawings. The first showed bare soil near the garden edge. The second showed the area after the caretaker had improved the ground cover. He wrote that less loose soil was visible in the later drawing, but he did not claim that the change was caused by one action alone. Other conditions, including the amount of rain, might have been different.

Gogo Mkhonta praised the careful sentence. “A good observation tells us what we saw. A good explanation also tells us what we still need to check.”

Tiko added a new page to the garden notebook. It showed the tray model, the contour map and the two dated observations. At the bottom he wrote: Protect the soil, watch where water travels, and ask for expert help before changing a slope.

The old rain drum tapped softly when the breeze crossed the yard. Tiko listened, then looked at the garden. The sound could not tell him how much rain would fall, but the class had learned how to prepare, observe and care for the land safely.$body$), E'\\s+')),
'[
  {"term":"soil erosion","definition":"The removal and movement of soil by water, wind or other forces."},
  {"term":"runoff","definition":"Water that flows over the land surface rather than soaking into the ground."},
  {"term":"mulch","definition":"A protective layer of material placed on the soil surface."},
  {"term":"contour line","definition":"A line on a map joining places that have the same height."},
  {"term":"deposition","definition":"The settling of material carried by water, wind or ice."}
]'::jsonb, 1, now(), now()
from public.studyspace_books b
where b.status = 'draft' and b.slug = 'tiko-and-the-rain-drum'
  and not exists (select 1 from public.studyspace_book_chapters c where c.book_id=b.id and c.chapter_number=5);
