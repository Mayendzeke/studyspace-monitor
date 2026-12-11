-- Record the final editorial expansion and glossary completion for The River Remembers.
-- Idempotent: append only when the marker is absent; never alter publication status.
update public.studyspace_book_chapters
set body = body || E'\n\n' || $addition$
On Friday, Mrs Dlamini asked Thandeka to explain her notebook to a partner who had missed the first lesson. Thandeka began with the photograph, then stopped and turned back to the first page. She realised that the picture alone did not tell the whole story. She needed to explain where it had been taken, when it had been taken and what the class had been able to see from that place.

Her partner, Musa, asked whether the river had always looked clear before the rain. Thandeka checked the dates in her notes. The earlier photograph had been taken on a different day, under different light. She could say that the water had appeared clearer in that image, but she could not claim that every part of the river had been clear. The two photographs were records of particular moments, not a complete history.

Together they made a timeline. They placed the earlier photograph first, then the rainy night, then the observation from the footbridge. Beside each event they wrote the source: class photograph, weather note or direct observation. Where they did not have information, they left a question mark. Musa suggested adding a line about what the class would check next. They wrote that they would compare observations from the same safe viewpoint after future rainfall, if conditions allowed.

Mrs Dlamini showed the pair how a timeline could make the order of events easier to understand without proving that one event caused another. The rain happened before the water looked muddier, but the class still needed to investigate how water moved across the land and whether other sources contributed. Thandeka added that explanation to the notebook.

At the end of the lesson, Musa said he understood why the class had not written a quick answer. Their notes were more useful because they showed the difference between what happened, what they thought might have happened and what they still needed to find out. Thandeka looked again at the first photograph. It was still an important clue, but it was only one part of a much larger investigation.

During the following week, Thandeka checked the timeline with the class. They noticed that the notes were strongest when each entry included a date, a place and a source. A sentence such as “the river changed” was too broad. A sentence that described the appearance at one viewing point on one afternoon was easier to understand and compare. They agreed to use the more precise wording in future records.

Musa asked whether a missing observation should be shown as zero. Mrs Dlamini explained that zero and missing information meant different things. Zero could be a real measured value, while a blank or “not observed” meant that no observation had been made. If they confused the two, a reader might think they had measured something they had not. Thandeka added a small note to the template: never replace missing information with a guess.

The class reviewed the template once more and made space for the name of the responsible adult who accompanied them, without recording private contact details. The final version was clear enough for another class to use, and flexible enough to record when a visit had to be cancelled for safety.$addition$,
version=version+1,updated_at=now()
where book_id=(select id from public.studyspace_books where slug='the-river-remembers' and status='draft')
and chapter_number=1
and position('On Friday, Mrs Dlamini asked Thandeka' in body)=0;

update public.studyspace_book_chapters c
set glossary = c.glossary || additions.terms, updated_at=now()
from public.studyspace_books b
join (values
(1,'[{"term":"timeline","definition":"A sequence that places events in the order in which they happened."},{"term":"viewpoint","definition":"The place from which an observation or photograph is made."}]'::jsonb),
(2,'[{"term":"comparison","definition":"An examination of two or more things to identify similarities and differences."}]'::jsonb),
(3,'[{"term":"infiltration","definition":"The process by which water enters and moves into the soil."}]'::jsonb),
(4,'[{"term":"scale","definition":"The relationship between a distance on a map and the real distance it represents."}]'::jsonb),
(5,'[{"term":"correlation","definition":"A relationship in which two things vary or occur together, without necessarily proving that one causes the other."},{"term":"tributary","definition":"A smaller stream or river that flows into a larger one."}]'::jsonb),
(6,'[{"term":"baseline","definition":"A starting measurement or record used for later comparison."},{"term":"commitment","definition":"A promise or agreed action that someone intends to carry out."}]'::jsonb),
(7,'[{"term":"frequency","definition":"How often an event or observation occurs."},{"term":"trend","definition":"A general pattern of change over time."}]'::jsonb),
(8,'[{"term":"catchment boundary","definition":"The dividing line separating neighbouring areas that drain towards different outlets."},{"term":"tributary","definition":"A smaller stream or river that flows into a larger one."}]'::jsonb),
(9,'[{"term":"limitation","definition":"A condition that restricts what information or a method can establish."}]'::jsonb)
) as additions(chapter_number,terms) on true
where c.book_id=b.id and b.slug='the-river-remembers' and b.status='draft'
and c.chapter_number=additions.chapter_number
and jsonb_array_length(c.glossary)<5;

update public.studyspace_book_chapters c
set word_count=cardinality(regexp_split_to_array(trim(c.body), E'\\s+'))
where c.book_id=(select id from public.studyspace_books where slug='the-river-remembers');
