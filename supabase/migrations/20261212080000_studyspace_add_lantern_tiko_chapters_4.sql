-- Add the next two chapters to each existing draft manuscript.
-- Insert-only and idempotent: do not overwrite existing chapter content or reader progress.
-- Books remain catalog-visible drafts; no publication-state changes.
insert into public.studyspace_book_chapters (book_id,chapter_number,title,body,word_count,glossary,version,created_at,updated_at)
select b.id,4,'A Change Worth Testing',$body$Lindiwe began the next week with a page of customer comments. Several people had asked for a brighter lantern. Others liked the soft light because it did not disturb people sitting together in the evening. One customer had asked for a stronger handle, and another wanted a smaller version that could fit on a desk.

Her first idea was to change everything at once. Her aunt stopped her gently. “If you change the size, light and handle together, how will you know which change made the product better?”

Lindiwe drew three columns in her notebook: the problem, the idea to test and the evidence she would look for. She chose the handle first because it was a clear improvement she could test without changing the light.

She made one sample using a different handle material. She checked that the handle was secure and that there were no sharp edges. Her aunt inspected the work too. They did not ask children to test the lantern near water or use it while connected to an electrical supply. The small solar light remained a self-contained unit, and they followed its supplied instructions.

Lindiwe called the sample a prototype. It was not ready for sale. It was an early version made to learn whether the change worked.

She carried it to the market in a closed box and showed it to a few adults who had previously bought a lantern. She asked them to hold it gently while she watched. The handle felt more comfortable, but one person noticed that the knot covered part of the label. Lindiwe wrote that down rather than defending her design.

At home she compared the cost of the new handle with the old one. The improved material cost more. If she used it, she might need to adjust the selling price or find a supplier with a better rate. She would not make that decision until she had checked the quality and calculated the full cost.

Her aunt suggested a simple quality checklist: handle firmly attached, edges smooth, label readable, jar clean and light working according to its instructions. Lindiwe added a date and a space for the person who checked each lantern. She understood that a checklist could reduce mistakes, but it could not guarantee that no problem would ever occur.

At school, she explained why she had tested one change at a time. Her teacher asked what she would do if the prototype failed. Lindiwe answered that she would record the result, improve the design or return to the earlier version. A failed test was useful if it prevented a larger mistake.

That evening, she wrote a new sentence at the top of the page: Do not promise what you have not tested. The next batch would wait until she had enough evidence to make a fair decision.$body$,cardinality(regexp_split_to_array(trim($body$Lindiwe began the next week with a page of customer comments. Several people had asked for a brighter lantern. Others liked the soft light because it did not disturb people sitting together in the evening. One customer had asked for a stronger handle, and another wanted a smaller version that could fit on a desk.

Her first idea was to change everything at once. Her aunt stopped her gently. “If you change the size, light and handle together, how will you know which change made the product better?”

Lindiwe drew three columns in her notebook: the problem, the idea to test and the evidence she would look for. She chose the handle first because it was a clear improvement she could test without changing the light.

She made one sample using a different handle material. She checked that the handle was secure and that there were no sharp edges. Her aunt inspected the work too. They did not ask children to test the lantern near water or use it while connected to an electrical supply. The small solar light remained a self-contained unit, and they followed its supplied instructions.

Lindiwe called the sample a prototype. It was not ready for sale. It was an early version made to learn whether the change worked.

She carried it to the market in a closed box and showed it to a few adults who had previously bought a lantern. She asked them to hold it gently while she watched. The handle felt more comfortable, but one person noticed that the knot covered part of the label. Lindiwe wrote that down rather than defending her design.

At home she compared the cost of the new handle with the old one. The improved material cost more. If she used it, she might need to adjust the selling price or find a supplier with a better rate. She would not make that decision until she had checked the quality and calculated the full cost.

Her aunt suggested a simple quality checklist: handle firmly attached, edges smooth, label readable, jar clean and light working according to its instructions. Lindiwe added a date and a space for the person who checked each lantern. She understood that a checklist could reduce mistakes, but it could not guarantee that no problem would ever occur.

At school, she explained why she had tested one change at a time. Her teacher asked what she would do if the prototype failed. Lindiwe answered that she would record the result, improve the design or return to the earlier version. A failed test was useful if it prevented a larger mistake.

That evening, she wrote a new sentence at the top of the page: Do not promise what you have not tested. The next batch would wait until she had enough evidence to make a fair decision.$body$),E'\\s+')),'[{"term":"prototype","definition":"An early version of a product made to test an idea."},{"term":"reliability","definition":"The ability of something to work as expected over time."},{"term":"quality check","definition":"A planned inspection to see whether a product meets agreed requirements."}]'::jsonb,1,now(),now()
from public.studyspace_books b
where b.status='draft' and b.slug='the-lantern-ledger'
and not exists (select 1 from public.studyspace_book_chapters c where c.book_id=b.id and c.chapter_number=4);

insert into public.studyspace_book_chapters (book_id,chapter_number,title,body,word_count,glossary,version,created_at,updated_at)
select b.id,5,'A Plan for the Rainy Day',$body$The market organiser announced that the next Saturday might be moved indoors if heavy rain arrived. Lindiwe looked at her plan and realised that she had prepared for the products but not for a change in the market arrangements.

She opened her ledger and wrote down what she knew. The table fee had already been paid. She had enough materials for a small batch, but she still needed packaging. If the market moved indoors, transport might cost more. If it was postponed, she might have to wait another week before receiving sales money.

Her aunt called this a cash-flow question. Lindiwe had to think not only about whether the business could make a profit, but also about when money would arrive and when bills had to be paid.

They made a simple list of expected payments and receipts by date. Lindiwe included the money she had saved from earlier sales, the cost of the materials and the amount needed for transport. She did not count hoped-for sales as money already received. The figures showed that she could prepare a smaller batch without using the money reserved for the next market fee.

“What if the market is cancelled?” she asked.

“Then we use the contingency plan,” her aunt said. “We protect the stock, keep the records and avoid spending money we may need later.”

Lindiwe decided to keep a small reserve. It would not be used for ordinary snacks or decorations. It was there for a genuine unexpected cost, such as replacing damaged packaging or paying for a necessary change in transport.

She also considered what to do with the lanterns if rain began while she was selling. Her aunt helped her choose a covered display area and a waterproof container for the stock. The electrical instructions supplied with each light would remain with the product. They would not demonstrate anything in wet conditions.

On Saturday morning, the market moved into the community hall. Lindiwe checked the new table location before unpacking. The indoor space was smaller, so she displayed fewer lanterns and kept the rest protected. She updated her plan rather than trying to force the original arrangement to work.

Sales were slower than the previous week, but she did not panic. She recorded each transaction and counted the cash at closing. The ledger showed that the day had covered its direct costs, although the surplus was smaller than she had hoped.

Lindiwe was glad she had kept a reserve. She had not needed to spend it, and that was a good result. She learned that planning for uncertainty did not mean predicting every event. It meant knowing which decisions could protect the project when circumstances changed.

At the bottom of the page she wrote: A careful plan can change when the facts change. The numbers help us choose what to do next.$body$,cardinality(regexp_split_to_array(trim($body$The market organiser announced that the next Saturday might be moved indoors if heavy rain arrived. Lindiwe looked at her plan and realised that she had prepared for the products but not for a change in the market arrangements.

She opened her ledger and wrote down what she knew. The table fee had already been paid. She had enough materials for a small batch, but she still needed packaging. If the market moved indoors, transport might cost more. If it was postponed, she might have to wait another week before receiving sales money.

Her aunt called this a cash-flow question. Lindiwe had to think not only about whether the business could make a profit, but also about when money would arrive and when bills had to be paid.

They made a simple list of expected payments and receipts by date. Lindiwe included the money she had saved from earlier sales, the cost of the materials and the amount needed for transport. She did not count hoped-for sales as money already received. The figures showed that she could prepare a smaller batch without using the money reserved for the next market fee.

“What if the market is cancelled?” she asked.

“Then we use the contingency plan,” her aunt said. “We protect the stock, keep the records and avoid spending money we may need later.”

Lindiwe decided to keep a small reserve. It would not be used for ordinary snacks or decorations. It was there for a genuine unexpected cost, such as replacing damaged packaging or paying for a necessary change in transport.

She also considered what to do with the lanterns if rain began while she was selling. Her aunt helped her choose a covered display area and a waterproof container for the stock. The electrical instructions supplied with each light would remain with the product. They would not demonstrate anything in wet conditions.

On Saturday morning, the market moved into the community hall. Lindiwe checked the new table location before unpacking. The indoor space was smaller, so she displayed fewer lanterns and kept the rest protected. She updated her plan rather than trying to force the original arrangement to work.

Sales were slower than the previous week, but she did not panic. She recorded each transaction and counted the cash at closing. The ledger showed that the day had covered its direct costs, although the surplus was smaller than she had hoped.

Lindiwe was glad she had kept a reserve. She had not needed to spend it, and that was a good result. She learned that planning for uncertainty did not mean predicting every event. It meant knowing which decisions could protect the project when circumstances changed.

At the bottom of the page she wrote: A careful plan can change when the facts change. The numbers help us choose what to do next.$body$),E'\\s+')),'[{"term":"reserve","definition":"Money kept aside for a future need or unexpected cost."},{"term":"cash flow","definition":"The movement of money into and out of a project or business."},{"term":"contingency","definition":"A possible event that someone prepares for in advance."}]'::jsonb,1,now(),now()
from public.studyspace_books b
where b.status='draft' and b.slug='the-lantern-ledger'
and not exists (select 1 from public.studyspace_book_chapters c where c.book_id=b.id and c.chapter_number=5);

insert into public.studyspace_book_chapters (book_id,chapter_number,title,body,word_count,glossary,version,created_at,updated_at)
select b.id,3,'The Day the Chart Changed',$body$After several weeks, the class chart had many dates and water-level marks. Tiko liked seeing the line rise after rain and fall when the garden needed water. He began to think he could guess how much water the next storm would bring.

Gogo Mkhonta reminded him that an estimate was not the same as a measurement. The barrel level depended on more than the rain. Some water flowed away from the roof, some remained in the gutter, and some was used in the garden. The chart showed what reached their container, not the total rain that had fallen.

One afternoon, the class noticed that the water level had dropped even though nobody had watered the garden. Tiko wondered if the chart was wrong. Zanele suggested checking the dates. They found that one group had written the level before the adults had finished using the water the previous day.

The teacher did not blame the group. She asked everyone to work out how the record could be clearer. They added two columns: the time the level was checked and whether water had been used since the previous reading. The next entry would include both.

The caretaker inspected the barrel and its fittings. He found a small leak near the outlet and repaired it. The learners watched from a safe distance. They did not open the lid, climb on the container or try to fix the pipe themselves.

The following week, the class compared readings taken at the same time each afternoon. The results were easier to understand. When the garden group used water, they recorded the amount taken according to the adult’s measuring container. When rain filled the barrel, they recorded the new level after the adults had checked the system.

Tiko noticed that the chart was not a perfect picture of the weather. It was a record of the school's water collection and use. That made it useful for planning the garden, but not for telling people how much rain had fallen in the whole community.

Gogo Mkhonta asked the children to explain the difference to a younger class. Tiko said, “We write what we actually saw. If we do not know something, we leave it as a question.”

The younger learners asked whether the barrel could run empty. Zanele explained that the class checked the level and watered only when the soil needed it. If there was not enough collected water, the adults would decide what to do. The children would never take water from an unsafe source.

At the end of the week, Tiko added a note to the chart: A good record tells what happened and when. It does not have to answer every question.

The old drum tapped softly in the breeze. Tiko no longer tried to guess the weather from its sound. He had learned to listen, observe and check.$body$,cardinality(regexp_split_to_array(trim($body$After several weeks, the class chart had many dates and water-level marks. Tiko liked seeing the line rise after rain and fall when the garden needed water. He began to think he could guess how much water the next storm would bring.

Gogo Mkhonta reminded him that an estimate was not the same as a measurement. The barrel level depended on more than the rain. Some water flowed away from the roof, some remained in the gutter, and some was used in the garden. The chart showed what reached their container, not the total rain that had fallen.

One afternoon, the class noticed that the water level had dropped even though nobody had watered the garden. Tiko wondered if the chart was wrong. Zanele suggested checking the dates. They found that one group had written the level before the adults had finished using the water the previous day.

The teacher did not blame the group. She asked everyone to work out how the record could be clearer. They added two columns: the time the level was checked and whether water had been used since the previous reading. The next entry would include both.

The caretaker inspected the barrel and its fittings. He found a small leak near the outlet and repaired it. The learners watched from a safe distance. They did not open the lid, climb on the container or try to fix the pipe themselves.

The following week, the class compared readings taken at the same time each afternoon. The results were easier to understand. When the garden group used water, they recorded the amount taken according to the adult’s measuring container. When rain filled the barrel, they recorded the new level after the adults had checked the system.

Tiko noticed that the chart was not a perfect picture of the weather. It was a record of the school's water collection and use. That made it useful for planning the garden, but not for telling people how much rain had fallen in the whole community.

Gogo Mkhonta asked the children to explain the difference to a younger class. Tiko said, “We write what we actually saw. If we do not know something, we leave it as a question.”

The younger learners asked whether the barrel could run empty. Zanele explained that the class checked the level and watered only when the soil needed it. If there was not enough collected water, the adults would decide what to do. The children would never take water from an unsafe source.

At the end of the week, Tiko added a note to the chart: A good record tells what happened and when. It does not have to answer every question.

The old drum tapped softly in the breeze. Tiko no longer tried to guess the weather from its sound. He had learned to listen, observe and check.$body$),E'\\s+')),'[{"term":"estimate","definition":"A reasonable judgement of an amount based on available information."},{"term":"comparison","definition":"Looking at two or more observations to notice similarities or differences."},{"term":"record","definition":"A stored account of what was observed or done."}]'::jsonb,1,now(),now()
from public.studyspace_books b
where b.status='draft' and b.slug='tiko-and-the-rain-drum'
and not exists (select 1 from public.studyspace_book_chapters c where c.book_id=b.id and c.chapter_number=3);

insert into public.studyspace_book_chapters (book_id,chapter_number,title,body,word_count,glossary,version,created_at,updated_at)
select b.id,4,'Seeds for the Dry Weeks',$body$The dry weeks arrived, and the garden began to look different. The spinach leaves were smaller, and the soil near the beans felt dry. Tiko wanted to use the stored water quickly, but Zanele reminded him of their schedule.

Gogo Mkhonta asked the class to inspect the garden with her. They touched the soil gently where the teacher showed them and looked for signs that the plants needed water. Some beds were still damp beneath the surface. Others were dry. The class learned that watering every plant in exactly the same way could waste water.

The teacher explained that the children could help protect the soil. With adult guidance, they spread a thin layer of dry leaves around some plants, keeping the material away from the stems. This was called mulch. It helped shade the soil and slow the loss of moisture. The children did not use unknown chemicals or collect material from unsafe places.

They also discussed which plants should be grown in the next season. Gogo Mkhonta explained that different crops have different needs. The class would ask the gardening club and local agricultural adviser which vegetables were suitable for their soil and the coming conditions. They would not assume that one seed could grow well everywhere.

Tiko suggested planting every empty space with beans. Zanele pointed to the chart. The class had already noticed that some beds received more sun than others. They decided to plan the rows first and leave enough space for the plants to grow. Their teacher introduced the idea of crop rotation: changing which crops grow in a bed over time can help manage soil nutrients and some pests.

The class made small labels for the seed trays. Each label showed the plant name and the date it was planted. They kept the trays where the adults had chosen, and the teacher showed them how to observe germination without pulling up the seeds.

A few days later, tiny green shoots appeared. Tiko wanted to count them all immediately, but the teacher asked the class to agree on a method. Each group would count one tray and record the number of seeds planted and the number that had sprouted. They would compare the results carefully, remembering that seeds did not all grow at the same speed.

The rain barrel remained closed and secure. Adults continued to manage the water collection system, while learners helped with light garden tasks under supervision. If the stored water became low, the class would reduce watering to what the plants needed and ask the adults for guidance.

At the end of the lesson, Tiko looked at the seedlings. They were small, but the class had a plan for them. He understood that caring for a garden was not one big action. It was many careful choices repeated over time.

He wrote a new line beneath the water chart: Save water, protect the soil and give each seed a fair chance to grow.$body$,cardinality(regexp_split_to_array(trim($body$The dry weeks arrived, and the garden began to look different. The spinach leaves were smaller, and the soil near the beans felt dry. Tiko wanted to use the stored water quickly, but Zanele reminded him of their schedule.

Gogo Mkhonta asked the class to inspect the garden with her. They touched the soil gently where the teacher showed them and looked for signs that the plants needed water. Some beds were still damp beneath the surface. Others were dry. The class learned that watering every plant in exactly the same way could waste water.

The teacher explained that the children could help protect the soil. With adult guidance, they spread a thin layer of dry leaves around some plants, keeping the material away from the stems. This was called mulch. It helped shade the soil and slow the loss of moisture. The children did not use unknown chemicals or collect material from unsafe places.

They also discussed which plants should be grown in the next season. Gogo Mkhonta explained that different crops have different needs. The class would ask the gardening club and local agricultural adviser which vegetables were suitable for their soil and the coming conditions. They would not assume that one seed could grow well everywhere.

Tiko suggested planting every empty space with beans. Zanele pointed to the chart. The class had already noticed that some beds received more sun than others. They decided to plan the rows first and leave enough space for the plants to grow. Their teacher introduced the idea of crop rotation: changing which crops grow in a bed over time can help manage soil nutrients and some pests.

The class made small labels for the seed trays. Each label showed the plant name and the date it was planted. They kept the trays where the adults had chosen, and the teacher showed them how to observe germination without pulling up the seeds.

A few days later, tiny green shoots appeared. Tiko wanted to count them all immediately, but the teacher asked the class to agree on a method. Each group would count one tray and record the number of seeds planted and the number that had sprouted. They would compare the results carefully, remembering that seeds did not all grow at the same speed.

The rain barrel remained closed and secure. Adults continued to manage the water collection system, while learners helped with light garden tasks under supervision. If the stored water became low, the class would reduce watering to what the plants needed and ask the adults for guidance.

At the end of the lesson, Tiko looked at the seedlings. They were small, but the class had a plan for them. He understood that caring for a garden was not one big action. It was many careful choices repeated over time.

He wrote a new line beneath the water chart: Save water, protect the soil and give each seed a fair chance to grow.$body$),E'\\s+')),'[{"term":"mulch","definition":"A layer of material placed on soil to help protect it and reduce water loss."},{"term":"germination","definition":"The process by which a seed begins to grow."},{"term":"rotation","definition":"A planned change in the use or position of something over time."}]'::jsonb,1,now(),now()
from public.studyspace_books b
where b.status='draft' and b.slug='tiko-and-the-rain-drum'
and not exists (select 1 from public.studyspace_book_chapters c where c.book_id=b.id and c.chapter_number=4);