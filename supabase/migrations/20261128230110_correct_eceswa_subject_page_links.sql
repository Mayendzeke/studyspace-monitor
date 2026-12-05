-- Correct ECESWA subject-page URLs using the official programme index links.
with official_subject_links(curriculum_name,subject_name,module_code,page_id,programme_code) as (
  values
  ('Eswatini Primary Certificate (EPC)','English Language','111',15,'EPC'),
  ('Eswatini Primary Certificate (EPC)','Mathematics','212',16,'EPC'),
  ('Eswatini Primary Certificate (EPC)','Siswati','414',17,'EPC'),
  ('Eswatini Primary Certificate (EPC)','French','434',18,'EPC'),
  ('Eswatini Primary Certificate (EPC)','Science','513',19,'EPC'),
  ('Eswatini Primary Certificate (EPC)','Social Studies','515',20,'EPC'),
  ('Eswatini Primary Certificate (EPC)','Agriculture','616',21,'EPC'),
  ('Eswatini Primary Certificate (EPC)','Consumer Science','627',22,'EPC'),
  ('Eswatini Primary Certificate (EPC)','Religious Education','631',23,'EPC'),
  ('Eswatini Primary Certificate (EPC)','Practical Arts and Technology','640',24,'EPC'),
  ('Eswatini Primary Certificate (EPC)','Expressive Arts','641',87,'EPC'),
  ('Eswatini Primary Certificate (EPC)','Health and Physical Education','642',89,'EPC'),
  ('Eswatini Primary Certificate (EPC)','ICT','645',90,'EPC'),
  ('Junior Certificate (JC)','English Language','101',25,'JC'),
  ('Junior Certificate (JC)','English Literature','120',26,'JC'),
  ('Junior Certificate (JC)','French','202',27,'JC'),
  ('Junior Certificate (JC)','Siswati','207',29,'JC'),
  ('Junior Certificate (JC)','Mathematics','309',30,'JC'),
  ('Junior Certificate (JC)','Science','414',31,'JC'),
  ('Junior Certificate (JC)','Agriculture','516',32,'JC'),
  ('Junior Certificate (JC)','Additional Mathematics','519',33,'JC'),
  ('Junior Certificate (JC)','Bookkeeping and Accounts','520',34,'JC'),
  ('Junior Certificate (JC)','Business Studies','521',35,'JC'),
  ('Junior Certificate (JC)','Development Studies','524',36,'JC'),
  ('Junior Certificate (JC)','Geography','527',37,'JC'),
  ('Junior Certificate (JC)','History','530',38,'JC'),
  ('Junior Certificate (JC)','Religious Education','533',39,'JC'),
  ('Junior Certificate (JC)','Design and Technology','537',40,'JC'),
  ('Junior Certificate (JC)','Consumer Science','540',41,'JC'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','First Language SiSwati','6870',43,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Siswati as a Second Language','6871',44,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','English Language','6873',45,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Literature in English','6875',46,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Agriculture','6882',47,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Biology','6884',48,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Physical Science','6888',49,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Geography','6890',50,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','History','6891',51,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Religious Education','6893',52,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Accounting','6896',53,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Business Studies','6897',54,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Economics','6899',55,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Design and Technology','6902',56,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Fashion and Fabrics','6904',57,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Food and Nutrition','6905',58,'EGCSE'),
  ('Eswatini General Certificate of Secondary Education (EGCSE)','Mathematics','6880',60,'EGCSE'),
  ('International General Certificate of Secondary Education (IGCSE)','Development Studies','0453',71,'IGCSE'),
  ('International General Certificate of Secondary Education (IGCSE)','ICT','0417',72,'IGCSE'),
  ('International General Certificate of Secondary Education (IGCSE)','French','520',73,'IGCSE'),
  ('Eswatini Prevocational Certificate of Secondary Education (EPCSE)','Agricultural Technology','5920',61,'EPCSE'),
  ('Eswatini Prevocational Certificate of Secondary Education (EPCSE)','Business Accounting','5921',62,'EPCSE'),
  ('Eswatini Prevocational Certificate of Secondary Education (EPCSE)','Entrepreneurship','5923',63,'EPCSE'),
  ('Eswatini Prevocational Certificate of Secondary Education (EPCSE)','Information and Communication Technology','5924',64,'EPCSE'),
  ('Eswatini Prevocational Certificate of Secondary Education (EPCSE)','Technical Studies','5925',65,'EPCSE'),
  ('Eswatini Prevocational Certificate of Secondary Education (EPCSE)','Food and Textiles Technology','5926',66,'EPCSE'),
  ('Lower Secondary Checkpoint Assessment (LSCA)','English','701',82,'LSCA'),
  ('Lower Secondary Checkpoint Assessment (LSCA)','Siswati','702',83,'LSCA'),
  ('Lower Secondary Checkpoint Assessment (LSCA)','Mathematics','703',84,'LSCA'),
  ('Lower Secondary Checkpoint Assessment (LSCA)','Science','704',85,'LSCA'),
  ('Eswatini Primary School Assessment (EPSA)','English Language','111',91,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','Mathematics','212',92,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','Siswati','414',93,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','French','434',94,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','Science','513',95,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','Social Studies','515',96,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','Agriculture','616',97,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','Consumer Science','627',98,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','Religious Education','631',99,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','Expressive Arts','641',101,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','Health and Physical Education','642',102,'EPSA'),
  ('Eswatini Primary School Assessment (EPSA)','ICT','645',103,'EPSA')
),
updated_offerings as (
  update public.studyspace_curriculum_offerings o
  set source_url='https://www.examscouncil.org.sz/programmes/subject.php?id='||l.page_id||'&programme='||l.programme_code,
      last_checked_at=now()
  from official_subject_links l
  where o.country='Eswatini'
    and o.source_type='exam_board'
    and o.curriculum_name=l.curriculum_name
    and o.subject_name=l.subject_name
    and o.module_code=l.module_code
  returning o.id
)
update public.curriculum_reference_registry r
set source_url='https://www.examscouncil.org.sz/programmes/subject.php?id='||l.page_id||'&programme='||l.programme_code,
    last_checked_at=now()
from official_subject_links l
where r.country='Eswatini'
  and r.source_type='exam_board_syllabus'
  and r.curriculum=l.curriculum_name
  and r.module_code=l.module_code
  and r.source_url like '%examscouncil.org.sz/programmes/subject.php%';
