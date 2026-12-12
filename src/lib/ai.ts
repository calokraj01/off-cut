import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { AI_MODEL, ANTHROPIC_API_KEY } from "./config";
import { CATEGORIES, CATEGORY_IDS } from "./constants";

const SuggestionSchema = z.object({
  category: z.enum(CATEGORY_IDS),
  keywords: z.array(z.string()),
  description: z.string(),
});
export type AiSuggestion = z.infer<typeof SuggestionSchema>;

const SYSTEM = `You help university design students describe leftover studio materials they are giving away on OFF-CUT, a campus reuse platform.
Given a listing's name and the student's own description, return:
- category: the best category id from this list: ${CATEGORIES.map((c) => `${c.id} (${c.label})`).join(", ")}.
- keywords: 3-6 short lowercase search terms another student might type (synonyms, common names). No sizes or quantities.
- description: the student's description lightly tidied for clarity and spelling, in plain friendly English, max 3 sentences.

Strict rules: Only use facts the student wrote. Never add or guess dimensions, thickness, quantity, condition, colour, brand, availability or material specifications that are not in their text. If their description is already clear, return it nearly unchanged.`;

/**
 * Optional AI helper. Returns null when no API key is configured or the model declines.
 * Output is only ever a suggestion: the listing form shows it for the student to accept or edit.
 */
export async function aiSuggest(name: string, description: string): Promise<AiSuggestion | null> {
  if (!ANTHROPIC_API_KEY) return null;
  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY, timeout: 30_000, maxRetries: 1 });
  const response = await client.messages.parse({
    model: AI_MODEL,
    max_tokens: 2000,
    system: SYSTEM,
    output_config: { effort: "low", format: zodOutputFormat(SuggestionSchema) },
    messages: [
      {
        role: "user",
        content: `Material name: ${name.slice(0, 120)}\n\nStudent's description:\n${description.slice(0, 1500)}`,
      },
    ],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) return null;
  const out = response.parsed_output;
  return {
    category: out.category,
    keywords: out.keywords.map((k) => k.trim().toLowerCase()).filter((k) => k && k.length <= 24).slice(0, 6),
    description: out.description.trim().slice(0, 1200),
  };
}
