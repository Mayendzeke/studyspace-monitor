const normalize = (value) => String(value ?? "")
  .normalize("NFKC")
  .toLocaleLowerCase()
  .replace(/[^\p{L}\p{N}\s]/gu, " ")
  .replace(/\s+/g, " ")
  .trim();

const STOP_WORDS = new Set([
  "what","when","where","why","how","which","who","whom","whose","does","did","do",
  "is","are","was","were","be","been","being","the","a","an","of","in","on","at",
  "to","for","from","and","or","but","it","they","their","them","this","that","these",
  "those","with","by","as","into","about","during","after","before","between","over",
  "under","there","here","then","than","also","can","could","would","should","will",
  "has","have","had","explain","describe","state","identify","give","name","list",
  "outline","summarise","summarize","compare","according","based","following",
]);

function topicTokens(value) {
  return normalize(value).split(" ").filter(token => token.length >= 3 && !STOP_WORDS.has(token));
}

function sharesQuestionEvidenceTopic(prompt, evidence) {
  const promptTokens = topicTokens(prompt);
  if (promptTokens.length === 0) return true;
  const evidenceTokens = new Set(topicTokens(evidence));
  return promptTokens.some(token => evidenceTokens.has(token));
}

export function validateAssessmentEvidenceQuestions(questions, sourceNotes, expectedCount) {
  if (!Array.isArray(questions) || questions.length !== expectedCount) {
    throw new Error("The assessment must contain exactly the requested number of questions.");
  }
  const source = normalize(sourceNotes);
  if (source.length < 80) {
    throw new Error("The approved study material does not contain enough readable source text.");
  }
  return questions.map((question, index) => {
    if (!question || typeof question !== "object" || Array.isArray(question)) {
      throw new Error("Question " + (index + 1) + " is not a valid question object.");
    }
    const prompt = String(question.prompt ?? "").trim();
    const evidence = String(question.source_evidence ?? "").trim();
    const reference = String(question.source_reference ?? "").trim();
    const excerpt = normalize(evidence);
    if (excerpt.length < 28 || !source.includes(excerpt)) {
      throw new Error("Question " + (index + 1) + " could not be matched to an exact excerpt in the supplied study material. No unsupported assessment was published.");
    }
    if (!reference || reference.length > 240 || !source.includes(normalize(reference))) {
      throw new Error("Question " + (index + 1) + " cites a source title or section that is not present in the supplied study material.");
    }
    if (!prompt || !sharesQuestionEvidenceTopic(prompt, evidence)) {
      throw new Error("Question " + (index + 1) + " does not appear to test the topic in its cited evidence.");
    }
    return {
      ...question,
      source_evidence: evidence.slice(0, 700),
      source_reference: reference.slice(0, 240),
    };
  });
}
