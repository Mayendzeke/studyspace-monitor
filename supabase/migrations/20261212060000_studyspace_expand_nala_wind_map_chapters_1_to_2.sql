-- Expand the existing draft chapters of Nala and the Wind Map.
-- Keep chapter identities, order, catalogue state, and learner progress unchanged.

update public.studyspace_book_chapters c
set body=$nala1$Nala liked questions more than guesses.

One Tuesday afternoon, she noticed that the washing on the line behind her home was blowing towards the east. The next day it leaned the other way. She asked her grandfather whether the wind had changed its mind.

“The wind has no mind,” he laughed. “But it does have a direction. How could you find out which way it is moving?”

Nala made a small wind ribbon with a strip of light cloth tied to a stick. With an adult beside her, she stood in an open, safe place away from roads and overhead wires. She watched the ribbon and drew an arrow in her notebook.

On the first day the ribbon pointed north-east. On the second day it pointed south. She wrote the date and time beside each arrow. At school she showed her teacher, Mr Dube. He asked whether two observations were enough to predict tomorrow’s weather.

Nala shook her head. “No. They only tell us what happened at those times.”

Mr Dube smiled. “That is the difference between observing a pattern and claiming certainty.”

Nala decided to collect more information. She would compare the wind direction at the same time each afternoon for one week and look for changes. She would also note the clouds, but she would not pretend that her small chart could replace an official weather forecast.

Her grandfather helped her choose a safe place in the yard where the ribbon could move freely. He checked that the stick was smooth and that the cloth was tied firmly. Nala learned not to stand near the road, power lines or trees with loose branches. If the weather became stormy, she would stop the activity and go indoors.

She drew a compass rose in the corner of her notebook. North, east, south and west were easier to remember when she could see them on the page. Her grandfather explained that a compass direction described where the wind came from, not where the ribbon pointed. Nala checked her arrows again and corrected the labels.

The next afternoon, the ribbon streamed towards the west. Nala looked at her compass rose and wrote that the wind was coming from the east. It was a small difference in wording, but it mattered. A map could confuse people if its labels were careless.

At dinner she told her family that she had changed one entry. Her cousin teased her for making a mistake. Nala explained that correcting a record was better than leaving an error for someone else to copy.

Her notebook was beginning to look like a map made of questions. She wanted to know whether the direction would change again, and whether other learners would observe the same thing from their own safe places.$nala1$,
word_count=cardinality(regexp_split_to_array(trim(c.body),E'\\s+')),
glossary='[{"term":"wind direction","definition":"The direction from which the wind is blowing."},{"term":"compass rose","definition":"A symbol on a map showing the main directions."},{"term":"observation","definition":"Information gathered by noticing and recording what happens."}]'::jsonb,
updated_at=now()
from public.studyspace_books b
where c.book_id=b.id and b.slug='nala-and-the-wind-map' and b.status='draft' and c.chapter_number=1;

update public.studyspace_book_chapters c
set body=$nala2$For seven afternoons, Nala drew one arrow in her notebook.

She used the same open space and the same simple ribbon. Sometimes she recorded clouds as well. On Thursday the ribbon moved gently. On Friday it flicked quickly, and Nala wrote that the wind seemed stronger. She did not use the words always or never. Her notes described only what she could see.

On the fourth afternoon, a neighbour asked why she was watching a piece of cloth instead of playing. Nala explained that the ribbon gave her a simple way to notice wind direction. The neighbour suggested that she also record whether the ribbon moved gently or strongly. Nala added a small scale to her page: calm movement, steady movement and lively movement. She knew it was a description, not a precise wind-speed measurement.

At the end of the week, she placed the pages on the table. The arrows did not all point in the same direction. There were two afternoons when the wind came from the east, but the other observations were different.

Her younger cousin wanted to know which way the wind would blow next Monday.

“I cannot know from this small map,” Nala said. “I can say what we observed this week. A forecast needs more information and proper weather instruments.”

Mr Dube helped the class turn their notebooks into a wall chart. Each learner added a date, an arrow and a short note. They noticed that measurements became easier to compare when everyone used the same method. One learner had recorded the direction the ribbon pointed, while another had recorded the direction the wind came from. Their arrows seemed to disagree until Mr Dube helped them identify the difference.

The class agreed on one convention: every arrow would show the direction the wind came from. They added a key to the chart so that anyone reading it would understand the symbols. They also kept the dates and observation times visible.

Nala noticed that the class chart had gaps. On one afternoon, rain had started before the observation. Another day, a learner had been away. Mr Dube said they should leave those spaces blank rather than invent results. A complete-looking chart was not necessarily an honest chart.

The class discussed why wind observations might differ between places. Buildings, hills and trees could affect local airflow. A ribbon in one yard might not show exactly what was happening at a weather station several kilometres away. The chart described the learners’ observations, not the whole region.

Nala was proud of the chart, but she was more proud of the careful words beside it. The class had not made a perfect prediction. They had learned how to collect information, describe a pattern and admit what remained unknown.

That evening, the washing line moved in a new direction. Nala added no arrow to her school chart. It was outside the week’s investigation.

Instead she smiled and opened a fresh page.

Tomorrow, there would be another question.$nala2$,
word_count=cardinality(regexp_split_to_array(trim(c.body),E'\\s+')),
glossary='[{"term":"pattern","definition":"A repeated or noticeable arrangement in observations."},{"term":"wind speed","definition":"How fast air is moving."},{"term":"data","definition":"Recorded facts or observations used for comparison and study."},{"term":"forecast","definition":"An informed estimate of future weather conditions."}]'::jsonb,
updated_at=now()
from public.studyspace_books b
where c.book_id=b.id and b.slug='nala-and-the-wind-map' and b.status='draft' and c.chapter_number=2;

update public.studyspace_book_chapters c
set word_count=cardinality(regexp_split_to_array(trim(c.body),E'\\s+'))
from public.studyspace_books b
where c.book_id=b.id and b.slug='nala-and-the-wind-map' and b.status='draft' and c.chapter_number in (1,2);
