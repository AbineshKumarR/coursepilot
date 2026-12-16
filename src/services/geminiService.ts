import { GoogleGenAI } from "@google/genai";
import type { Course } from "../types/course";
import type { Review } from "../types/review";

// Lazily instantiate the Gemini client.
function getAIClient(): GoogleGenAI | null {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

  if (!apiKey) return null;

  return new GoogleGenAI({ apiKey });
}

async function generatePlainText(
  prompt: string,
  emptyFallback: string,
  errorFallback: string
): Promise<string> {
  const ai = getAIClient();

  if (!ai) {
    return "AI insights are unavailable because VITE_GEMINI_API_KEY is not configured.";
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });

    return response.text || emptyFallback;
  } catch (error) {
    console.error("Gemini Error:", error);
    return errorFallback;
  }
}

export async function getCourseSummary(
  course: Course,
  reviews: Review[]
): Promise<string> {
  const reviewsText = reviews
    .map(
      (review) => `
[Easiness: ${review.rating}/5]
Teaching Method: ${review.teachingMethod}
Exam Structure: ${review.examStructure}
Leniency: ${review.leniency}
Grading Comments: ${review.gradingComments}
Extra Classes: ${review.extraClasses}
General Feedback: ${review.comment}
`
    )
    .join("\n---\n");

  const prompt = `
You are an academic analysis tool. Summarize these student reviews for "${course.name}".

IMPORTANT:
1. DO NOT use markdown formatting.
2. DO NOT use asterisks (*) for bolding or bullet points.
3. DO NOT use hash symbols (#) for headers.
4. Use plain text only. Use capital letters for headers and simple dashes (-) for lists.

Data from multiple students:
${reviewsText}

Provide a concise synthesis covering:
1. COMMON TEACHING STYLE: How do instructors usually deliver this course?
2. EXAM & GRADING INSIGHT: What is the paper pattern and is grading generally fair or harsh?
3. LOGISTICS: Mention if extra classes are common.
4. VERDICT: Overall student sentiment.

Be direct and professional.
`;

  return generatePlainText(
    prompt,
    "Summary analysis not available.",
    "The AI is currently processing other academic data. Please check back later."
  );
}

export async function askAboutCourse(
  question: string,
  course: Course,
  reviews: Review[]
): Promise<string> {
  const context = reviews
    .map(
      (review) =>
        `Teaching: ${review.teachingMethod}. Exam: ${review.examStructure}. Grading: ${review.gradingComments}. General: ${review.comment}`
    )
    .join(" | ");

  const prompt = `
Student Question: "${question}"
Context for "${course.name}": ${context}

IMPORTANT: Provide a plain text answer. DO NOT use markdown characters like * or #.

Answer the student's question based strictly on the provided feedback. If not mentioned, state that information is unavailable.
`;

  return generatePlainText(
    prompt,
    "No specific data found for this query.",
    "Service temporarily unavailable."
  );
}