-- Continue the two catalog-visible draft manuscripts with insert-only chapters.
-- No publication, learner-progress, or existing-chapter state is changed.
with new_chapters(slug, chapter_number, chapter_title, chapter_body, chapter_glossary) as (
  values
  (
    'nala-and-the-wind-map',
    4,
    'The Map with Missing Places',
    $nala$Nala spread the class wind map across the library table. It showed the school, the garden and the open field, but Mr Dube noticed that the drawing did not explain how far apart the places were. “A map can look convincing and still leave readers guessing,” he said. “What would help someone understand the space?”

The class began with a simple scale. Mr Dube drew a line on the board and explained that a map scale represents a real distance using a shorter distance on paper. The learners used a ruler to measure a practice map and followed its scale to estimate the distance between two marked points. They checked their calculations with a partner before adding any measurements to their own map.

Nala wanted to draw every path and building. Her teacher asked her to think about the purpose of the map first. The class was studying wind observations, not making a detailed plan of the school. They agreed to include only the places needed to explain where observations had been made: the open field, the sheltered garden edge and the classroom veranda.

They added a north arrow so readers could understand direction. Then they created a key. A blue arrow showed the direction from which the wind had been observed. A small circle marked an observation point. A dotted line showed a route used by the class when moving between approved observation places. The key explained each symbol in words as well as pictures.

One learner suggested adding the names of children who had recorded each result. Nala paused. Mr Dube explained that a learning map did not need learners’ full names or private details. The group decided to use team labels such as Group A and Group B. They would not mark anyone’s home, daily route or personal contact information.

The next challenge was the missing places. The class had observations from the field and the veranda, but no safe observation had been made near the road. Nala wanted to fill the gap with an arrow based on what she thought the wind was doing. Mr Dube reminded her that a blank space was more honest than an invented result. They marked the area “not observed” and added a note explaining why.

They also compared the map with the weather station report. The station was not on the school grounds, so they used a different symbol for it. A note explained that the station reading came from an external source and might not match conditions at the school at the same moment. Nala added the report date and time beside the symbol.

When the class displayed the map, another teacher asked whether the longest arrow meant the strongest wind. The learners checked their key. Their arrows showed direction only; they had not measured wind speed. Nala added a note in a box: “Arrow direction does not show wind strength.” She was glad the question had revealed a possible misunderstanding before the map was shared more widely.

For homework, the class studied a small imaginary map with a scale of one centimetre to one hundred metres. They measured two routes and explained which was shorter. They also identified the north arrow, key and observation points. The next day, Nala used the answers to check that the map symbols were clear.

Mr Dube asked what made a map trustworthy. Nala said it needed a clear purpose, a scale when distance mattered, a direction marker, a key and honest notes about missing information. She added that the map should not reveal private details. Her teacher nodded. “A useful map does not pretend to show everything. It shows what matters and tells readers what it cannot show.”

Nala rolled the map carefully and placed it beside the observation notebook. The wind still changed from one part of the school to another, but now the class had a better way to describe where each observation came from. The empty space on the map no longer looked like a mistake. It was a reminder to ask a better question before drawing the next line.$nala$,
    '[{"term":"map scale","definition":"A relationship between a distance on a map and the corresponding real distance."},{"term":"legend or key","definition":"An explanation of the symbols and colours used on a map."},{"term":"north arrow","definition":"A map symbol that shows the direction of north."},{"term":"observation point","definition":"A location where an observation or measurement is made."},{"term":"not observed","definition":"A clear label showing that information was not collected for a place or period."}]'::jsonb
  ),
  (
    'the-river-remembers',
    10,
    'A Question for the Catchment Meeting',
    $river$The school’s environmental notebook was almost ready to be shared at the community catchment meeting. Thandeka checked the map one more time. Every photograph had a date and a viewpoint. The class had separated direct observations from information supplied by other people, and questions that still needed checking were marked clearly.

Mrs Dlamini explained what a catchment meeting was for. People who live, work or provide services in an area may need to discuss how water moves through the land and how decisions in one place can affect another. The meeting would include community representatives and people with relevant responsibilities. The learners were invited to share their educational work, not to make decisions on behalf of the community.

The class prepared three pages. The first showed the catchment map and its key. The second listed observations made from approved public viewing points. The third contained questions for the meeting. They checked that no page included private household details, names of children or directions to sensitive locations.

Sipho wanted to write that the nearby activity was the cause of every change they had seen in the river. Zanele reminded him that the notebook did not prove that. They had not taken water samples or tested for pollutants. A photograph could show visible colour or floating material, but it could not identify a chemical or establish whether water was safe. The class changed the sentence to say that they had noticed conditions worth asking qualified people about.

They also reviewed the sources. A public map had helped them understand the shape of the catchment. A caretaker had explained when a maintenance activity took place. An environmental officer had described the proper channel for reporting a concern. The learners wrote the source and date beside each item, and they kept the officer’s explanation separate from their own observations.

At the meeting, Thandeka introduced the project. She explained that the class had worked from safe places and had not entered the river, handled unknown material or collected samples. She showed how the map distinguished observations, outside information and unanswered questions. When someone asked whether the river was polluted, she answered carefully: “Our school project cannot determine water quality. We are asking which qualified service can assess the concern.”

A community representative suggested that the class should send its notes to the appropriate local office. Mrs Dlamini agreed to help the school follow the correct reporting process. The learners would not contact unfamiliar people privately or share photographs that identified children. Any further investigation would be arranged by responsible adults and qualified personnel.

The meeting also raised a question about rubbish seen near one public path. The class had recorded the date and viewpoint, but it did not know who had left it there. Thandeka asked whether the municipality or another responsible service managed that area. A representative offered to confirm the correct contact and explain how the concern should be reported. The class wrote down the action, the person responsible for following up and the date by which the school hoped to receive guidance.

Back at school, the learners created an action record with four headings: question, evidence already available, person or service to consult, and next review date. They did not promise that the river would change because of one meeting. Their aim was to make sure a concern reached the right people and that the class could learn from the response.

Two weeks later, Mrs Dlamini shared a written reply from the relevant office. It explained which public information was available and how a community concern could be referred for assessment. The reply did not provide a laboratory result, and the class did not treat it as one. They added it to the notebook as an external response, with its date and source.

Thandeka noticed that the notebook now contained more than maps and photographs. It also showed how to ask a fair question, identify the limits of the evidence and record what happened next. The class updated its final page: observe safely, describe accurately, consult the right people and keep a record of the response.

When the notebook was placed in the library, younger learners asked whether they could continue the project. Mrs Dlamini said they could study public maps, read approved information and make observations from safe places under teacher guidance. Any sampling, testing or work near the water would remain the responsibility of qualified adults following the proper procedures.

Thandeka closed the cover. The river still held questions the class could not answer. That no longer felt like failure. Their work had helped turn uncertainty into a clear, responsible request for information, and the next step belonged to the people equipped to investigate it.$river$,
    '[{"term":"catchment","definition":"An area of land where water drains towards a shared river, lake or outlet."},{"term":"stakeholder","definition":"A person or organisation with an interest or responsibility in an issue."},{"term":"evidence","definition":"Information used to support or assess a statement or explanation."},{"term":"referral","definition":"Passing a concern to the appropriate person or service for action."},{"term":"water quality assessment","definition":"A qualified process using suitable methods to evaluate the condition of water."}]'::jsonb
  )
)
insert into public.studyspace_book_chapters
  (book_id, chapter_number, title, body, word_count, glossary, version, created_at, updated_at)
select b.id, n.chapter_number, n.chapter_title, n.chapter_body,
       cardinality(regexp_split_to_array(trim(n.chapter_body), E'\\s+')),
       n.chapter_glossary, 1, now(), now()
from new_chapters n
join public.studyspace_books b on b.slug = n.slug
where b.status = 'draft' and not exists (
  select 1 from public.studyspace_book_chapters c
  where c.book_id = b.id and c.chapter_number = n.chapter_number
);
