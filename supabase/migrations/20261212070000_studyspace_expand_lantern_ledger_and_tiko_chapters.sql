-- Expand existing draft chapters for The Lantern Ledger and Tiko and the Rain Drum.
-- Preserve chapter IDs, order, catalogue visibility, draft state, and learner progress.
-- Update only chapter body, word_count, and updated_at; no publication changes.
update public.studyspace_book_chapters c
set body=$body$Lindiwe had made twelve small solar lanterns from safe, reusable jars, recycled card and inexpensive lights. She planned to sell them at the Saturday market. Her friends liked the idea, but her aunt asked a question Lindiwe had not considered.

“How much does each lantern cost you to make?”

Lindiwe guessed. She had bought a packet of lights, string, labels and glue over several days. She could remember the total of one receipt, but not the others.

Her aunt gave her a ruled notebook. “A business needs a memory that is more reliable than a person’s guess.”

Together they listed the materials and the amount paid for each. They divided shared materials across the twelve lanterns. They also included a small amount for transport and packaging. Lindiwe was surprised: the jars had been free, but the lanterns were not.

Her aunt showed her how to separate fixed and variable costs. The table fee would stay the same whether Lindiwe sold one lantern or twelve. The light, label and other materials used for each lantern increased with every unit made. Lindiwe copied the figures into two columns so she would not mix them up.

They added the costs of the materials and the market fee. Then they divided the shared costs fairly across the twelve lanterns. Lindiwe checked the arithmetic twice. If she forgot even a small cost, her selling price could look profitable while quietly using money needed for the next batch.

She wrote the total cost on the first page and divided it by twelve to estimate the cost of one lantern. Then she considered the time she had spent cleaning the jars, preparing the card and assembling each item. Her aunt reminded her that time had value, even when family members helped.

“What if I charge only a little more than the materials?” Lindiwe asked.

“Then you may not have enough to replace what you used, pay the market fee next time or improve the product,” her aunt replied. “But a price must also make sense to customers.”

Lindiwe visited the market with her aunt before setting the final price. She looked at other small household products, but she did not simply copy their prices. Their materials, quality and costs might be different. She asked a few shoppers what features mattered to them: brightness, a handle, a neat finish and a price they could afford.

Back home, she compared three possible prices in her notebook. At the lowest price, she would barely cover the full cost if all twelve sold. At the highest, the lantern might be difficult for her intended customers to afford. The middle price left a modest surplus while remaining reasonable for the market.

Her aunt asked her to explain the choice rather than just point to the number. Lindiwe showed the cost per lantern, the amount allowed for her work and the small margin for future materials. She also wrote that the light was intended for ordinary use and that customers should follow the safety instructions supplied with it.

“If I set the price too low, I may sell everything and still lose money,” she said.

“Exactly,” her aunt replied. “And if the price is too high, people may choose something else. A good price needs arithmetic and judgement.”

Lindiwe wrote the word budget above the figures. Beneath it she added a note: estimate first, record every payment, and check the result after the market. Her market plan was beginning to look like something she could explain.$body$,
    word_count=cardinality(regexp_split_to_array(trim($body$Lindiwe had made twelve small solar lanterns from safe, reusable jars, recycled card and inexpensive lights. She planned to sell them at the Saturday market. Her friends liked the idea, but her aunt asked a question Lindiwe had not considered.

“How much does each lantern cost you to make?”

Lindiwe guessed. She had bought a packet of lights, string, labels and glue over several days. She could remember the total of one receipt, but not the others.

Her aunt gave her a ruled notebook. “A business needs a memory that is more reliable than a person’s guess.”

Together they listed the materials and the amount paid for each. They divided shared materials across the twelve lanterns. They also included a small amount for transport and packaging. Lindiwe was surprised: the jars had been free, but the lanterns were not.

Her aunt showed her how to separate fixed and variable costs. The table fee would stay the same whether Lindiwe sold one lantern or twelve. The light, label and other materials used for each lantern increased with every unit made. Lindiwe copied the figures into two columns so she would not mix them up.

They added the costs of the materials and the market fee. Then they divided the shared costs fairly across the twelve lanterns. Lindiwe checked the arithmetic twice. If she forgot even a small cost, her selling price could look profitable while quietly using money needed for the next batch.

She wrote the total cost on the first page and divided it by twelve to estimate the cost of one lantern. Then she considered the time she had spent cleaning the jars, preparing the card and assembling each item. Her aunt reminded her that time had value, even when family members helped.

“What if I charge only a little more than the materials?” Lindiwe asked.

“Then you may not have enough to replace what you used, pay the market fee next time or improve the product,” her aunt replied. “But a price must also make sense to customers.”

Lindiwe visited the market with her aunt before setting the final price. She looked at other small household products, but she did not simply copy their prices. Their materials, quality and costs might be different. She asked a few shoppers what features mattered to them: brightness, a handle, a neat finish and a price they could afford.

Back home, she compared three possible prices in her notebook. At the lowest price, she would barely cover the full cost if all twelve sold. At the highest, the lantern might be difficult for her intended customers to afford. The middle price left a modest surplus while remaining reasonable for the market.

Her aunt asked her to explain the choice rather than just point to the number. Lindiwe showed the cost per lantern, the amount allowed for her work and the small margin for future materials. She also wrote that the light was intended for ordinary use and that customers should follow the safety instructions supplied with it.

“If I set the price too low, I may sell everything and still lose money,” she said.

“Exactly,” her aunt replied. “And if the price is too high, people may choose something else. A good price needs arithmetic and judgement.”

Lindiwe wrote the word budget above the figures. Beneath it she added a note: estimate first, record every payment, and check the result after the market. Her market plan was beginning to look like something she could explain.$body$),E'\\s+')),
    updated_at=now()
from public.studyspace_books b
where c.book_id=b.id and b.slug='the-lantern-ledger' and b.status='draft' and c.chapter_number=1;

update public.studyspace_book_chapters c
set body=$body$On market morning, Lindiwe arranged her lanterns on a clean cloth and placed a small sign beside them. She kept the notebook and a pencil in a tin under the table. Her aunt helped her check that the display was stable and that the lanterns were not connected to unsafe wiring. The small solar lights were switched off until customers wanted to see them.

By midday she had sold five lanterns. Two customers paid with larger notes, and she returned their change. A younger buyer asked whether she could pay later. Lindiwe politely explained that she could not offer credit that day because she needed the money to replace the materials.

She wrote each sale in the ledger: the time, the item, the amount received and the change returned. Her aunt suggested that she keep the money for sales separate from her own spending money. Lindiwe placed the cash in a labelled envelope and did not use it to buy snacks.

When she counted the cash, the total was less than the sales column in her notebook.

Her first thought was that someone had taken a coin. She almost accused the boy who had helped carry the table, but then she stopped. The boy had been beside her all morning, helping customers and arranging the display. She remembered her aunt’s advice: check the evidence before deciding what happened.

They reviewed the entries one by one. One customer had paid with two coins and a note, but Lindiwe had written down the amount before giving the correct change. She had counted the sale twice. A second entry had the right amount but had been copied into the wrong row.

It was a small mistake, not theft.

Lindiwe corrected the entry with a single line through the wrong figure, wrote the right amount beside it and added her initials. She did not erase the mistake. The notebook now showed what had happened and how she had corrected it.

Her aunt asked her to calculate the expected cash again. Lindiwe started with the opening float, added the money received from sales and subtracted the change she had given customers. The result matched the cash in the envelope. She understood why the opening float needed to be recorded: without it, the final cash total could be confusing.

A customer returned to ask about a lantern’s handle. Lindiwe listened and wrote the suggestion in a separate feedback column. She did not change the sales record, because a suggestion was not a payment. The ledger was becoming more useful because each kind of information had its own place.

At the end of the day she counted the cash again. The total matched her corrected record. She had sold eight lanterns and had enough to cover their costs, with a little left over. She did not call all the cash profit. Some of it would be needed to replace materials, pay the next market fee and cover other costs.

The missing coin had been a missing step in her thinking. Lindiwe learned that careful records were not about proving she never made mistakes. They were about making mistakes visible and correcting them honestly.

Before packing up, she thanked the boy who had helped her. She also wrote a short note about what had gone well and what she needed to improve: count change carefully, record transactions immediately and check the cash before closing.$body$,
    word_count=cardinality(regexp_split_to_array(trim($body$On market morning, Lindiwe arranged her lanterns on a clean cloth and placed a small sign beside them. She kept the notebook and a pencil in a tin under the table. Her aunt helped her check that the display was stable and that the lanterns were not connected to unsafe wiring. The small solar lights were switched off until customers wanted to see them.

By midday she had sold five lanterns. Two customers paid with larger notes, and she returned their change. A younger buyer asked whether she could pay later. Lindiwe politely explained that she could not offer credit that day because she needed the money to replace the materials.

She wrote each sale in the ledger: the time, the item, the amount received and the change returned. Her aunt suggested that she keep the money for sales separate from her own spending money. Lindiwe placed the cash in a labelled envelope and did not use it to buy snacks.

When she counted the cash, the total was less than the sales column in her notebook.

Her first thought was that someone had taken a coin. She almost accused the boy who had helped carry the table, but then she stopped. The boy had been beside her all morning, helping customers and arranging the display. She remembered her aunt’s advice: check the evidence before deciding what happened.

They reviewed the entries one by one. One customer had paid with two coins and a note, but Lindiwe had written down the amount before giving the correct change. She had counted the sale twice. A second entry had the right amount but had been copied into the wrong row.

It was a small mistake, not theft.

Lindiwe corrected the entry with a single line through the wrong figure, wrote the right amount beside it and added her initials. She did not erase the mistake. The notebook now showed what had happened and how she had corrected it.

Her aunt asked her to calculate the expected cash again. Lindiwe started with the opening float, added the money received from sales and subtracted the change she had given customers. The result matched the cash in the envelope. She understood why the opening float needed to be recorded: without it, the final cash total could be confusing.

A customer returned to ask about a lantern’s handle. Lindiwe listened and wrote the suggestion in a separate feedback column. She did not change the sales record, because a suggestion was not a payment. The ledger was becoming more useful because each kind of information had its own place.

At the end of the day she counted the cash again. The total matched her corrected record. She had sold eight lanterns and had enough to cover their costs, with a little left over. She did not call all the cash profit. Some of it would be needed to replace materials, pay the next market fee and cover other costs.

The missing coin had been a missing step in her thinking. Lindiwe learned that careful records were not about proving she never made mistakes. They were about making mistakes visible and correcting them honestly.

Before packing up, she thanked the boy who had helped her. She also wrote a short note about what had gone well and what she needed to improve: count change carefully, record transactions immediately and check the cash before closing.$body$),E'\\s+')),
    updated_at=now()
from public.studyspace_books b
where c.book_id=b.id and b.slug='the-lantern-ledger' and b.status='draft' and c.chapter_number=2;

update public.studyspace_book_chapters c
set body=$body$The following week, Lindiwe did not rush to make more lanterns. First she looked at her notebook.

Eight had sold. Four had remained. She wrote down the questions she wanted to answer: Which designs had people chosen? Which materials had cost the most? Had the time spent making each lantern been reasonable? Would a smaller size be useful?

She asked customers what they liked and listened without arguing. Some wanted brighter light. Others wanted a handle that was easier to carry. One person suggested a version for a desk, but Lindiwe knew she would need to test its stability before making any promise. She recorded the feedback but did not treat every suggestion as a guaranteed sale.

She compared the cost of the original design with the cost of a smaller one. She also set aside part of the surplus for replacing supplies. Her aunt reminded her that money left after a market day was not automatically money she should spend.

“Some of it belongs to the next batch,” Lindiwe said.

They prepared a simple cash plan. Lindiwe listed the money she expected to receive, the materials she would need to buy and the market fee due before the next Saturday. She left a small reserve for unexpected costs. Her aunt explained that a cash plan was not a promise that every sale would happen. It was a way to prepare and notice early if the business might run short of money.

At school, Lindiwe showed her class the ledger. She explained revenue, costs and profit. Revenue was the money received from sales before costs were deducted. Profit was what remained after the relevant costs had been subtracted. She also described the mistake she had corrected and why she had kept the original entry visible.

A classmate asked whether a business was successful only when it made money.

Lindiwe thought about it. “Money matters because it helps the project continue. But a good business also has to be safe, fair and honest. If the lantern breaks or the buyer feels cheated, the figures are not the whole story.”

Another learner asked whether she could reduce the price to sell all the remaining lanterns. Lindiwe said she would first compare the lower price with the cost of each item and consider whether the reduction was temporary. Selling quickly was not automatically a good decision if each sale created a loss.

The class discussed waste. The jars had been reused, but the card and packaging still needed to be chosen carefully. Lindiwe decided to keep the packaging simple and to explain how customers could reuse or recycle it. She would not claim that the lanterns were completely harmless to the environment; she could only describe the materials she had actually used.

She wrote a new heading on the next page: Improvements to test. Under it she listed a stronger handle, clearer instructions and a way to protect the label from rain. She planned to test each change before spending money on a larger batch.

Her aunt looked through the notebook and noticed that Lindiwe had added dates to every entry. “Now someone else could understand what happened,” she said.

Lindiwe smiled. The notebook was no longer just a list of sales. It had become a tool for making better decisions. The next market would bring new results, and she was ready to record them honestly.$body$,
    word_count=cardinality(regexp_split_to_array(trim($body$The following week, Lindiwe did not rush to make more lanterns. First she looked at her notebook.

Eight had sold. Four had remained. She wrote down the questions she wanted to answer: Which designs had people chosen? Which materials had cost the most? Had the time spent making each lantern been reasonable? Would a smaller size be useful?

She asked customers what they liked and listened without arguing. Some wanted brighter light. Others wanted a handle that was easier to carry. One person suggested a version for a desk, but Lindiwe knew she would need to test its stability before making any promise. She recorded the feedback but did not treat every suggestion as a guaranteed sale.

She compared the cost of the original design with the cost of a smaller one. She also set aside part of the surplus for replacing supplies. Her aunt reminded her that money left after a market day was not automatically money she should spend.

“Some of it belongs to the next batch,” Lindiwe said.

They prepared a simple cash plan. Lindiwe listed the money she expected to receive, the materials she would need to buy and the market fee due before the next Saturday. She left a small reserve for unexpected costs. Her aunt explained that a cash plan was not a promise that every sale would happen. It was a way to prepare and notice early if the business might run short of money.

At school, Lindiwe showed her class the ledger. She explained revenue, costs and profit. Revenue was the money received from sales before costs were deducted. Profit was what remained after the relevant costs had been subtracted. She also described the mistake she had corrected and why she had kept the original entry visible.

A classmate asked whether a business was successful only when it made money.

Lindiwe thought about it. “Money matters because it helps the project continue. But a good business also has to be safe, fair and honest. If the lantern breaks or the buyer feels cheated, the figures are not the whole story.”

Another learner asked whether she could reduce the price to sell all the remaining lanterns. Lindiwe said she would first compare the lower price with the cost of each item and consider whether the reduction was temporary. Selling quickly was not automatically a good decision if each sale created a loss.

The class discussed waste. The jars had been reused, but the card and packaging still needed to be chosen carefully. Lindiwe decided to keep the packaging simple and to explain how customers could reuse or recycle it. She would not claim that the lanterns were completely harmless to the environment; she could only describe the materials she had actually used.

She wrote a new heading on the next page: Improvements to test. Under it she listed a stronger handle, clearer instructions and a way to protect the label from rain. She planned to test each change before spending money on a larger batch.

Her aunt looked through the notebook and noticed that Lindiwe had added dates to every entry. “Now someone else could understand what happened,” she said.

Lindiwe smiled. The notebook was no longer just a list of sales. It had become a tool for making better decisions. The next market would bring new results, and she was ready to record them honestly.$body$),E'\\s+')),
    updated_at=now()
from public.studyspace_books b
where c.book_id=b.id and b.slug='the-lantern-ledger' and b.status='draft' and c.chapter_number=3;

update public.studyspace_book_chapters c
set body=$body$Tiko heard the sound every afternoon.

When the wind crossed the school yard, an old empty drum beside the garden made a soft dum-dum-dum. The other children called it the rain drum, although it had never made rain.

Tiko wondered why the sound changed. Some days it was loud. On other days it was quiet. He thought the drum might be trying to tell them something about the clouds.

Their teacher, Gogo Mkhonta, helped the class look closely. The drum had a loose lid, and the wind moved it against the rim. The sound was not a message from the clouds. It was a simple vibration: the lid moved, touched the drum and made the air vibrate so that the children could hear a sound.

“What else can we do when we hear that sound?” Tiko asked.

The school garden was dry. The class had planted beans and spinach, but they often forgot to collect water when it rained. Gogo Mkhonta suggested that the children draw a plan for a safe rainwater collection barrel. Adults would inspect the roof and gutter, install the barrel, cover it securely and decide how the stored water could be used.

Tiko drew a roof, a gutter and a barrel with a lid. His friend Zanele added a small sign: Water for the garden.

The class listed what they would need: a suitable covered container, a secure base, a screen to catch leaves and a safe way for adults to take water out. Gogo Mkhonta explained that children should not climb onto roofs, handle tools or connect gutters. Those jobs belonged to responsible adults.

The class also talked about clean water. Rainwater collected from a roof was not automatically safe to drink. Dust, bird droppings and other material could enter the gutter or container. The children agreed that nobody should drink from the barrel. They would keep it covered, use it only as the adults instructed and wash their hands after gardening.

Tiko wanted to know how much rain might fill the barrel. Gogo Mkhonta drew a simple picture of rain falling on a roof and moving through a gutter. The amount collected would depend on how much rain fell, the size of the roof area and how much water was lost along the way. Their class did not need to guess a number. They could observe the level after rain and record it with adult help.

The old drum made another hollow sound. This time Tiko smiled.

“Maybe it can remind us to prepare,” he said.

Gogo Mkhonta nodded. “A reminder is useful when it leads us to a safe plan.”$body$,
    word_count=cardinality(regexp_split_to_array(trim($body$Tiko heard the sound every afternoon.

When the wind crossed the school yard, an old empty drum beside the garden made a soft dum-dum-dum. The other children called it the rain drum, although it had never made rain.

Tiko wondered why the sound changed. Some days it was loud. On other days it was quiet. He thought the drum might be trying to tell them something about the clouds.

Their teacher, Gogo Mkhonta, helped the class look closely. The drum had a loose lid, and the wind moved it against the rim. The sound was not a message from the clouds. It was a simple vibration: the lid moved, touched the drum and made the air vibrate so that the children could hear a sound.

“What else can we do when we hear that sound?” Tiko asked.

The school garden was dry. The class had planted beans and spinach, but they often forgot to collect water when it rained. Gogo Mkhonta suggested that the children draw a plan for a safe rainwater collection barrel. Adults would inspect the roof and gutter, install the barrel, cover it securely and decide how the stored water could be used.

Tiko drew a roof, a gutter and a barrel with a lid. His friend Zanele added a small sign: Water for the garden.

The class listed what they would need: a suitable covered container, a secure base, a screen to catch leaves and a safe way for adults to take water out. Gogo Mkhonta explained that children should not climb onto roofs, handle tools or connect gutters. Those jobs belonged to responsible adults.

The class also talked about clean water. Rainwater collected from a roof was not automatically safe to drink. Dust, bird droppings and other material could enter the gutter or container. The children agreed that nobody should drink from the barrel. They would keep it covered, use it only as the adults instructed and wash their hands after gardening.

Tiko wanted to know how much rain might fill the barrel. Gogo Mkhonta drew a simple picture of rain falling on a roof and moving through a gutter. The amount collected would depend on how much rain fell, the size of the roof area and how much water was lost along the way. Their class did not need to guess a number. They could observe the level after rain and record it with adult help.

The old drum made another hollow sound. This time Tiko smiled.

“Maybe it can remind us to prepare,” he said.

Gogo Mkhonta nodded. “A reminder is useful when it leads us to a safe plan.”$body$),E'\\s+')),
    updated_at=now()
from public.studyspace_books b
where c.book_id=b.id and b.slug='tiko-and-the-rain-drum' and b.status='draft' and c.chapter_number=1;

update public.studyspace_book_chapters c
set body=$body$The next rainy day came while the children were in class. Water ran from the roof and splashed onto the path. Their teacher asked the class to watch from the doorway, away from the slippery ground. Nobody went outside during the storm.

After the rain had stopped, the adults checked the collection barrel. Its lid was secure, and a simple screen kept leaves out of the gutter. Gogo Mkhonta showed the children how the adults would use the stored water for the garden. The children were given a watering schedule so that every group had a turn.

Tiko wanted to know whether the barrel had collected a lot of water. An adult showed the class the marked level from a safe position. They wrote the date and level on a chart. The teacher explained that one observation could not tell them how much rain had fallen across the whole area. It only described the water collected at their school.

At first, Tiko wanted to water every plant himself. Zanele reminded him that the garden belonged to the whole class. They divided the jobs: one group checked the soil, another filled the watering cans under adult supervision, and another wrote the dates on a chart. The children carried only the small cans they could manage safely. They never climbed on the barrel or opened its lid.

Soon the beans stood taller. The spinach leaves spread like small green hands. The class did not use more water than the garden needed. They learned to check the soil before watering. If the soil was still damp, they could wait. Saving water meant using it carefully, not simply pouring it onto every plant.

One afternoon, the barrel level was lower than expected. Tiko wondered whether someone had taken the water. Gogo Mkhonta asked the class to consider other explanations before blaming anyone. Some water had been used for the garden, and a small amount might have been lost through a loose connection. The adults checked the fittings and repaired a drip. The class updated its notes instead of making an accusation.

Tiko painted a new picture for the barrel. It showed a roof, a drop of rain and many hands around a seedling. Zanele helped him add a reminder: adults manage the tank; learners help with the garden.

The old drum still made its dum-dum sound when the wind moved the lid. It was no longer a mysterious instrument. It had become a reminder of three things: notice what is happening, make a safe plan and share the work.

When visitors asked who had helped the garden, Tiko pointed to the whole class.

“A garden grows better when everybody cares for it,” he said.

The children looked at their chart. It held dates, water levels and notes about the plants. It was not a weather station and it could not predict the next storm. But it helped them understand how their school collected and used water.

Before going home, Tiko checked that the tools had been returned and that the watering cans were stored neatly. The barrel remained closed and secured. The garden was ready for the next day, and the class had learned that caring for water was a job they could share safely.$body$,
    word_count=cardinality(regexp_split_to_array(trim($body$The next rainy day came while the children were in class. Water ran from the roof and splashed onto the path. Their teacher asked the class to watch from the doorway, away from the slippery ground. Nobody went outside during the storm.

After the rain had stopped, the adults checked the collection barrel. Its lid was secure, and a simple screen kept leaves out of the gutter. Gogo Mkhonta showed the children how the adults would use the stored water for the garden. The children were given a watering schedule so that every group had a turn.

Tiko wanted to know whether the barrel had collected a lot of water. An adult showed the class the marked level from a safe position. They wrote the date and level on a chart. The teacher explained that one observation could not tell them how much rain had fallen across the whole area. It only described the water collected at their school.

At first, Tiko wanted to water every plant himself. Zanele reminded him that the garden belonged to the whole class. They divided the jobs: one group checked the soil, another filled the watering cans under adult supervision, and another wrote the dates on a chart. The children carried only the small cans they could manage safely. They never climbed on the barrel or opened its lid.

Soon the beans stood taller. The spinach leaves spread like small green hands. The class did not use more water than the garden needed. They learned to check the soil before watering. If the soil was still damp, they could wait. Saving water meant using it carefully, not simply pouring it onto every plant.

One afternoon, the barrel level was lower than expected. Tiko wondered whether someone had taken the water. Gogo Mkhonta asked the class to consider other explanations before blaming anyone. Some water had been used for the garden, and a small amount might have been lost through a loose connection. The adults checked the fittings and repaired a drip. The class updated its notes instead of making an accusation.

Tiko painted a new picture for the barrel. It showed a roof, a drop of rain and many hands around a seedling. Zanele helped him add a reminder: adults manage the tank; learners help with the garden.

The old drum still made its dum-dum sound when the wind moved the lid. It was no longer a mysterious instrument. It had become a reminder of three things: notice what is happening, make a safe plan and share the work.

When visitors asked who had helped the garden, Tiko pointed to the whole class.

“A garden grows better when everybody cares for it,” he said.

The children looked at their chart. It held dates, water levels and notes about the plants. It was not a weather station and it could not predict the next storm. But it helped them understand how their school collected and used water.

Before going home, Tiko checked that the tools had been returned and that the watering cans were stored neatly. The barrel remained closed and secured. The garden was ready for the next day, and the class had learned that caring for water was a job they could share safely.$body$),E'\\s+')),
    updated_at=now()
from public.studyspace_books b
where c.book_id=b.id and b.slug='tiko-and-the-rain-drum' and b.status='draft' and c.chapter_number=2;