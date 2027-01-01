# Study Space Reading Library manuscript import

The Founder completes manuscripts outside Study Space (for example, using Gemini on the web or ChatGPT) and imports the finished work into Monitor. The Reading Library does not call Gemini, Gemma or another generative provider to write or expand books.

## Accepted source formats

- PDF: selectable text is extracted in the browser. Scanned/image-only PDFs must be converted to a text-based PDF or Word document before import.
- Word: .docx files are extracted in the browser.
- Plain text and Markdown: chapters are split on headings such as `Chapter 1: The Beginning`.
- Structured JSON: `studyspace-book-package-v1` accepts chapter objects with optional glossaries and comprehension questions. The existing `studyspace-reading-room-v1` manifest remains supported and keeps its stricter validation.
- ZIP: a package may contain `book.json` / `manifest.json`, or ordered .txt / .md chapter files.

## Workflow

1. Create and save a draft book record with its title, author, language, genre, age range and education levels.
2. Select the draft as the import destination.
3. Upload the finished manuscript or paste text created with ChatGPT.
4. Review the extracted chapter preview and resolve chapter-number conflicts explicitly.
5. Import. The original source is retained in the private `studyspace-resources` bucket under the signed-in administrator's `resources/reading-library` folder. Only chapter text and structured activities are written to Reading Library tables.
6. Add or review glossaries and comprehension questions, then follow the existing language, formal educator, assessment, approval and publication gates.

## Structured book package format

```json
{
  "format": "studyspace-book-package-v1",
  "book": { "slug": "example-book" },
  "chapters": [
    {
      "chapter_number": 1,
      "title": "The Beginning",
      "body": "Full chapter text...",
      "glossary": [{ "term": "resilient", "definition": "Able to recover after difficulty." }],
      "questions": [
        {
          "question_type": "multiple_choice",
          "prompt": "Which choice best describes the main character?",
          "options": ["Careful", "Careless"],
          "language": "English",
          "skill": "inferential",
          "difficulty": "medium",
          "sort_order": 1,
          "answer_key": "Careful",
          "accepted_answers": [],
          "explanation": "The chapter provides evidence for this choice."
        }
      ]
    }
  ]
}
```

Answer keys are saved only through the authenticated private answer-key RPC. The source file and extracted chapters remain drafts until human review and publication approval are completed. Import does not call an AI API.
