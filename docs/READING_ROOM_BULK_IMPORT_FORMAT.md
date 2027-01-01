# Study Space Reading Room bulk import format

> The former standalone bulk-import panel has been retired. This JSON format remains supported inside the new **Bring in a finished book** importer (select the JSON file directly or place it inside a ZIP package). For new work, the simpler `studyspace-book-package-v1` format is also available.

The Monitor Reading Room bulk importer accepts a JSON file with the top-level format identifier `studyspace-reading-room-v1`.

## Safety and workflow

- The importer only targets existing catalogue records by their unique book slug.
- Every book must remain in `draft` status during import.
- The entire manifest is validated before the first database write.
- Chapters are upserted by `book_id,chapter_number`; questions are upserted by `chapter_id,sort_order`. Re-running a partially completed import is therefore safe and updates matching records rather than duplicating them.
- Answer keys are never included in public chapter bodies or question rows. They are written only through `save_studyspace_book_question_answer_key`, which enforces the authenticated MFA-verified administrator check.
- A question is marked published only after its private answer key has been saved successfully.
- The importer never approves or publishes a book. Editorial review, legal review and final publication remain separate human-controlled gates.

## Required checks

Each book must contain at least 10 chapters, every chapter must have 3,000–5,000 story words, and the total must be at least 30,000 story words. Every chapter needs at least five glossary entries and six questions. Every question must have a private `answer_key`; multiple-choice questions need at least two options. The question skill and type must match the database taxonomy.

## JSON shape

```json
{
  "format": "studyspace-reading-room-v1",
  "books": [
    {
      "slug": "example-book-slug",
      "chapters": [
        {
          "chapter_number": 1,
          "title": "Chapter title",
          "body": "Full story text, at least 1,000 words.",
          "glossary": [
            { "term": "Evidence", "definition": "Information used to support or challenge an explanation." }
          ],
          "questions": [
            {
              "question_type": "multiple_choice",
              "prompt": "Which statement is supported by the chapter?",
              "options": ["Option A", "Option B", "Option C"],
              "language": "English",
              "skill": "literal",
              "difficulty": "easy",
              "sort_order": 1,
              "answer_key": "Option A",
              "accepted_answers": [],
              "explanation": "The chapter states this directly."
            }
          ]
        }
      ]
    }
  ]
}
```

The example is illustrative, not a complete importable book. The importer requires exactly six fully-authored question/key pairs per chapter and all length/glossary gates.
