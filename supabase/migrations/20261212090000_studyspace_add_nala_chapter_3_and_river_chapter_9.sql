-- Extend the two existing draft manuscripts without changing prior chapters,
-- catalogue visibility, publication status, or learner reading progress.
-- Insert-only and safe to re-run.
insert into public.studyspace_book_chapters
  (book_id, chapter_number, title, body, word_count, glossary, version, created_at, updated_at)
select b.id, 3, 'The Weather Station Question',
$body$The new page in Nala’s notebook began with a question: Could the class compare its observations with information from a weather station?

Mr Dube brought a printed weather report to school. It showed the conditions recorded at a nearby station, including temperature, rainfall and wind. He explained that weather stations use instruments and agreed methods so that observations can be compared over time. The class could learn from the report, but it could not assume that the station experienced exactly the same conditions as their school.

Nala placed the report beside the wall chart. On Tuesday, the station had recorded a wind direction similar to the one the class had noted. On Wednesday, the directions were different. She wondered whether one of the groups had made a mistake.

Mr Dube asked the class to check the details before deciding. They compared the dates, observation times and direction key. The station report used a standard time, while one group had made its observation later in the afternoon. The difference might have mattered because wind can change during the day.

The class wrote down three possible explanations: the wind had changed between the two observation times; the conditions at the school differed from those at the station; or one of the observations had been recorded incorrectly. They did not choose an explanation without evidence.

Nala liked that approach. It gave the class something useful to investigate without pretending that every question had an immediate answer.

Mr Dube showed them a simple table. The first column held the date, the second the time, the third the wind direction and the fourth the source of the information. A final column described any limitation. The learners copied the headings into their notebooks.

They filled in one row using their own chart and another using the station report. In the source column they wrote “school ribbon observation” and “weather station report”. In the limitation column they noted that the school ribbon was a simple indicator, not a calibrated instrument, and that the station was in a different location.

A learner suggested combining all the arrows into one large average. Mr Dube asked what an average direction would mean if some arrows pointed north and others south. The class realised that directions were not ordinary numbers that could always be added and divided. They would first need to group the observations carefully and explain the method they used.

Instead, they made a frequency table. They counted how many school observations came from each compass direction during the week. They kept the station results in a separate table. The two tables could be compared, but the class did not mix the sources.

Nala noticed that east appeared most often in the school observations. She wrote, “East was the most frequently recorded direction in our seven observations.” Mr Dube praised the sentence because it described the evidence and named the size of the sample. He reminded them that seven observations could not describe every day of the season.

The class then discussed why weather information mattered to people. Farmers might use forecasts when planning work. Families could prepare for very hot conditions or heavy rain. Drivers and outdoor workers might need warnings about dangerous weather. Mr Dube explained that people should follow official alerts rather than rely on a classroom chart when making safety decisions.

For homework, Nala asked her grandfather how he used weather forecasts. He said he checked reliable updates before planning a long journey or working outdoors. He did not treat a forecast as a promise. It was an informed estimate based on observations, instruments and scientific models.

The next morning, Nala added a final note to her chart: “Our map helps us learn how to observe. Official forecasts help people make decisions about coming weather.”

She looked at the two tables and saw that the class had gained more than a collection of arrows. They had learned to identify the source of information, compare methods and explain uncertainty. Their next task would be to present the results so that another class could understand exactly what had been observed—and what had not.$body$,
cardinality(regexp_split_to_array(trim($body$The new page in Nala’s notebook began with a question: Could the class compare its observations with information from a weather station?

Mr Dube brought a printed weather report to school. It showed the conditions recorded at a nearby station, including temperature, rainfall and wind. He explained that weather stations use instruments and agreed methods so that observations can be compared over time. The class could learn from the report, but it could not assume that the station experienced exactly the same conditions as their school.

Nala placed the report beside the wall chart. On Tuesday, the station had recorded a wind direction similar to the one the class had noted. On Wednesday, the directions were different. She wondered whether one of the groups had made a mistake.

Mr Dube asked the class to check the details before deciding. They compared the dates, observation times and direction key. The station report used a standard time, while one group had made its observation later in the afternoon. The difference might have mattered because wind can change during the day.

The class wrote down three possible explanations: the wind had changed between the two observation times; the conditions at the school differed from those at the station; or one of the observations had been recorded incorrectly. They did not choose an explanation without evidence.

Nala liked that approach. It gave the class something useful to investigate without pretending that every question had an immediate answer.

Mr Dube showed them a simple table. The first column held the date, the second the time, the third the wind direction and the fourth the source of the information. A final column described any limitation. The learners copied the headings into their notebooks.

They filled in one row using their own chart and another using the station report. In the source column they wrote “school ribbon observation” and “weather station report”. In the limitation column they noted that the school ribbon was a simple indicator, not a calibrated instrument, and that the station was in a different location.

A learner suggested combining all the arrows into one large average. Mr Dube asked what an average direction would mean if some arrows pointed north and others south. The class realised that directions were not ordinary numbers that could always be added and divided. They would first need to group the observations carefully and explain the method they used.

Instead, they made a frequency table. They counted how many school observations came from each compass direction during the week. They kept the station results in a separate table. The two tables could be compared, but the class did not mix the sources.

Nala noticed that east appeared most often in the school observations. She wrote, “East was the most frequently recorded direction in our seven observations.” Mr Dube praised the sentence because it described the evidence and named the size of the sample. He reminded them that seven observations could not describe every day of the season.

The class then discussed why weather information mattered to people. Farmers might use forecasts when planning work. Families could prepare for very hot conditions or heavy rain. Drivers and outdoor workers might need warnings about dangerous weather. Mr Dube explained that people should follow official alerts rather than rely on a classroom chart when making safety decisions.

For homework, Nala asked her grandfather how he used weather forecasts. He said he checked reliable updates before planning a long journey or working outdoors. He did not treat a forecast as a promise. It was an informed estimate based on observations, instruments and scientific models.

The next morning, Nala added a final note to her chart: “Our map helps us learn how to observe. Official forecasts help people make decisions about coming weather.”

She looked at the two tables and saw that the class had gained more than a collection of arrows. They had learned to identify the source of information, compare methods and explain uncertainty. Their next task would be to present the results so that another class could understand exactly what had been observed—and what had not.$body$), E'\\s+')),
'[
  {"term":"weather station","definition":"A place where instruments and agreed methods are used to observe and record weather."},
  {"term":"calibrated instrument","definition":"A measuring instrument checked against a known standard."},
  {"term":"frequency table","definition":"A table showing how often each value or category occurs."},
  {"term":"limitation","definition":"A factor that restricts what information or a method can show."}
]'::jsonb, 1, now(), now()
from public.studyspace_books b
where b.status = 'draft' and b.slug = 'nala-and-the-wind-map'
  and not exists (
    select 1 from public.studyspace_book_chapters c
    where c.book_id = b.id and c.chapter_number = 3
  );

insert into public.studyspace_book_chapters
  (book_id, chapter_number, title, body, word_count, glossary, version, created_at, updated_at)
select b.id, 9, 'The Evidence We Can Share',
$body$The catchment map had become the most requested page in the school’s environmental notebook. Learners from other classes wanted to know how the blue lines, dotted routes and question marks had been chosen. Thandeka was pleased, but she also worried that someone might look at the map and mistake a possibility for a proven fact.

Mrs Dlamini agreed that the class should prepare a clear explanation before sharing it. “Good information needs good labels,” she said. “People should be able to tell what you observed, what someone else reported and what still needs checking.”

The class spread its notes across a table. They sorted each item into three groups. The first group contained direct observations made from approved, safe places: the colour of the water at the public viewing point, the condition of vegetation visible from the path and the date of each photograph. The second group contained information supplied by the caretaker, environmental officer and public maps. The third group contained questions and possible explanations that had not yet been confirmed.

Sipho suggested using three different symbols. A solid circle would mark a direct class observation. A square would identify information from another source, with the source written beside it. A question mark would show an issue that still needed investigation. The class tested the key on a copy of the map. It made the difference much easier to understand.

They also checked the dates. One photograph had been taken before a period of heavy rain, while another had been taken several days afterwards. Putting them side by side without dates could make the river appear to have changed for no clear reason. Thandeka added the date, time and viewpoint to every photograph caption.

Zanele noticed that two notes used the word “pollution”. The class had seen cloudy water and litter near the path, but they had not tested the water or identified every material in it. Mrs Dlamini asked them to choose words that matched their evidence. They changed one caption to “water appeared cloudy at the observation point” and another to “litter visible beside the path”. The revised descriptions were less dramatic but more accurate.

The environmental officer visited the school to review the draft. She explained that water quality could involve several properties, such as temperature, acidity, dissolved oxygen, nutrients and the presence of certain microorganisms or substances. Different tests answer different questions. A photograph cannot establish whether water is safe to drink, and the learners should never taste or handle river water.

She also explained that trained people use suitable equipment and follow safety procedures when collecting samples. The class would not collect samples themselves. If the responsible authorities decided that testing was needed, qualified personnel would plan and carry it out.

The officer read the map legend and praised the distinction between observation and interpretation. She suggested adding a source list and a short note explaining that the map was an educational record, not an official survey. The class added both.

Next, they prepared a one-page summary. It explained the question that started the investigation, the safe observation points, the dates of the photographs and the patterns the learners had noticed. It also included a section titled “What we cannot conclude”. There they wrote that they could not identify the source of the cloudy water, determine whether the river was safe, or decide which drainage route was responsible for any sediment.

Some learners thought the final section made their work look incomplete. Thandeka disagreed. She said that the section showed readers where further evidence was needed. The environmental officer agreed: an honest account of uncertainty made the report more useful to the people who could investigate.

The class presented the summary at assembly. Sipho explained the difference between a source and a pathway. Zanele described how ground cover affected the movement of soil in their classroom model, while reminding everyone that a model could not prove what happened at every hillside. Thandeka showed the map key and explained why each symbol mattered.

After the presentation, a parent asked whether the school would organise a clean-up beside the river. Mrs Dlamini said that any activity near the water would first need a safety assessment and permission from the responsible people. The learners could help with a supervised school-ground litter survey, but they would not enter the riverbank or handle unknown waste.

The school agreed to share the summary with the community group and the relevant local office. It did not announce a cause or promise a repair. Instead, it asked the responsible people to review the documented questions and advise on appropriate next steps.

Thandeka placed the finished summary in the notebook. The first page still showed the original photograph of brown water. The latest page showed a map, a source list, careful captions and a record of unanswered questions.

The river had not become a simple story with one explanation. The class had learned something more valuable: evidence could help a community ask better questions, communicate fairly and decide what should be investigated by people with the right knowledge and authority.

As the bell rang, Sipho looked at the map once more. “We thought we were making a picture of the river,” he said.

“We were also learning how to be responsible with information,” Thandeka replied.

Mrs Dlamini closed the notebook gently. The investigation would continue, but the learners now knew how to share what they had found without claiming more than the evidence could support.$body$,
cardinality(regexp_split_to_array(trim($body$The catchment map had become the most requested page in the school’s environmental notebook. Learners from other classes wanted to know how the blue lines, dotted routes and question marks had been chosen. Thandeka was pleased, but she also worried that someone might look at the map and mistake a possibility for a proven fact.

Mrs Dlamini agreed that the class should prepare a clear explanation before sharing it. “Good information needs good labels,” she said. “People should be able to tell what you observed, what someone else reported and what still needs checking.”

The class spread its notes across a table. They sorted each item into three groups. The first group contained direct observations made from approved, safe places: the colour of the water at the public viewing point, the condition of vegetation visible from the path and the date of each photograph. The second group contained information supplied by the caretaker, environmental officer and public maps. The third group contained questions and possible explanations that had not yet been confirmed.

Sipho suggested using three different symbols. A solid circle would mark a direct class observation. A square would identify information from another source, with the source written beside it. A question mark would show an issue that still needed investigation. The class tested the key on a copy of the map. It made the difference much easier to understand.

They also checked the dates. One photograph had been taken before a period of heavy rain, while another had been taken several days afterwards. Putting them side by side without dates could make the river appear to have changed for no clear reason. Thandeka added the date, time and viewpoint to every photograph caption.

Zanele noticed that two notes used the word “pollution”. The class had seen cloudy water and litter near the path, but they had not tested the water or identified every material in it. Mrs Dlamini asked them to choose words that matched their evidence. They changed one caption to “water appeared cloudy at the observation point” and another to “litter visible beside the path”. The revised descriptions were less dramatic but more accurate.

The environmental officer visited the school to review the draft. She explained that water quality could involve several properties, such as temperature, acidity, dissolved oxygen, nutrients and the presence of certain microorganisms or substances. Different tests answer different questions. A photograph cannot establish whether water is safe to drink, and the learners should never taste or handle river water.

She also explained that trained people use suitable equipment and follow safety procedures when collecting samples. The class would not collect samples themselves. If the responsible authorities decided that testing was needed, qualified personnel would plan and carry it out.

The officer read the map legend and praised the distinction between observation and interpretation. She suggested adding a source list and a short note explaining that the map was an educational record, not an official survey. The class added both.

Next, they prepared a one-page summary. It explained the question that started the investigation, the safe observation points, the dates of the photographs and the patterns the learners had noticed. It also included a section titled “What we cannot conclude”. There they wrote that they could not identify the source of the cloudy water, determine whether the river was safe, or decide which drainage route was responsible for any sediment.

Some learners thought the final section made their work look incomplete. Thandeka disagreed. She said that the section showed readers where further evidence was needed. The environmental officer agreed: an honest account of uncertainty made the report more useful to the people who could investigate.

The class presented the summary at assembly. Sipho explained the difference between a source and a pathway. Zanele described how ground cover affected the movement of soil in their classroom model, while reminding everyone that a model could not prove what happened at every hillside. Thandeka showed the map key and explained why each symbol mattered.

After the presentation, a parent asked whether the school would organise a clean-up beside the river. Mrs Dlamini said that any activity near the water would first need a safety assessment and permission from the responsible people. The learners could help with a supervised school-ground litter survey, but they would not enter the riverbank or handle unknown waste.

The school agreed to share the summary with the community group and the relevant local office. It did not announce a cause or promise a repair. Instead, it asked the responsible people to review the documented questions and advise on appropriate next steps.

Thandeka placed the finished summary in the notebook. The first page still showed the original photograph of brown water. The latest page showed a map, a source list, careful captions and a record of unanswered questions.

The river had not become a simple story with one explanation. The class had learned something more valuable: evidence could help a community ask better questions, communicate fairly and decide what should be investigated by people with the right knowledge and authority.

As the bell rang, Sipho looked at the map once more. “We thought we were making a picture of the river,” he said.

“We were also learning how to be responsible with information,” Thandeka replied.

Mrs Dlamini closed the notebook gently. The investigation would continue, but the learners now knew how to share what they had found without claiming more than the evidence could support.$body$), E'\\s+')),
'[
  {"term":"water quality","definition":"The condition of water described by physical, chemical and biological properties."},
  {"term":"dissolved oxygen","definition":"Oxygen gas present in water, available to aquatic organisms."},
  {"term":"interpretation","definition":"An explanation or meaning assigned to observations or evidence."},
  {"term":"source list","definition":"A record identifying where information in a report came from."}
]'::jsonb, 1, now(), now()
from public.studyspace_books b
where b.status = 'draft' and b.slug = 'the-river-remembers'
  and not exists (
    select 1 from public.studyspace_book_chapters c
    where c.book_id = b.id and c.chapter_number = 9
  );
