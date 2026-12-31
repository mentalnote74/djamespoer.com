import { longPostingLimit, evaluationInstructions, evaluationSchema, EvaluationUnavailable } from './jd-contract.ts';
import type { EvaluationTruth } from './jd-contract.ts';
import { incompleteInventory } from './jd-policy.ts';
import type { EvaluationContext } from './jd-policy.ts';
import { guidanceInstructions } from './private-evaluator-guidance.ts';
import type { PrivateGuidanceRule } from './private-evaluator-guidance.ts';
import { boundedBytes } from './evidence-validation.ts';
export interface JdReasoner {
  evaluate(
    jd: string,
    truths: EvaluationTruth[],
    context?: EvaluationContext,
    audit?: (metadata: Record<string, string | number | null>, response: unknown) => Promise<void>,
    guidance?: readonly PrivateGuidanceRule[],
    recovery?: boolean,
  ): Promise<unknown>;
}
const observations = new WeakMap<object, Record<string, string | number | null>>();
export function providerMetadata(value: unknown) {
  return value && typeof value === 'object' ? (observations.get(value) ?? {}) : {};
}
// Reuses the existing Responses API approach. Provider config never comes from a request.
export function openAiReasoner(
  key: string,
  model: string,
  transport: typeof fetch = fetch,
  lookupOnly = false,
  requiredLines: readonly number[] = [],
): JdReasoner {
  if (lookupOnly && model !== 'gpt-6-luna') throw new EvaluationUnavailable('lookup_model');
  let requested = false;
  return {
    async evaluate(jd, truths, context = incompleteInventory, audit, guidance = [], recovery = false) {
      // Request-local refs avoid copying UUIDs through model output. The provider
      // schema constrains the complete choice set; only the server maps to truth IDs.
      const references = new Map(truths.map((t, i) => ['t' + (i + 1), t.truthId]));
      const sourceLines = jd
        .split('\n')
        .filter((line) => line.trim())
        .map((text, i) => ({ id: 'j' + (i + 1), text }));
      const passages = new Map(sourceLines.map((line) => [line.id, line.text]));
      const schema = structuredClone(evaluationSchema);
      schema.properties.requirements.items.properties.evidence.items.properties.truthId =
        Object.assign(
          {},
          schema.properties.requirements.items.properties.evidence.items.properties.truthId,
          { ...(references.size && { enum: [...references.keys()] }) },
        );
      schema.properties.requirements.items.properties.jdQuote = Object.assign(
        {},
        schema.properties.requirements.items.properties.jdQuote,
        { enum: [...passages.keys()] },
      );
      Reflect.deleteProperty(
        schema.properties.requirements.items.properties.evidence.items.properties,
        'quote',
      );
      if (!references.size) Object.assign(schema.properties.requirements.items.properties.evidence, { maxItems: 0 });
      schema.properties.requirements.items.properties.evidence.items.required = [
        'truthId',
        'relation',
      ];
      const requiredIds = lookupOnly ? requiredLines.map(position => 'j' + position) : [];
      const coverage = requiredIds.length
        ? '\nReturn at least one separately assessed row per listed source ID, including repeated items. ' +
          'Keep all rows in numeric source order. Keep distinct clauses of one source together. ' +
          'Preserve alternatives and split independent criteria. Never pad, omit or merge unrelated items. ' +
          'Maximum ' + longPostingLimit + ' rows. Required IDs: ' +
          requiredIds.join(',')
        : '';
      const envelope = {
        model,
        instructions:
          evaluationInstructions + guidanceInstructions(guidance) + coverage +
          (lookupOnly ? '\nYou have a short list of candidate facts, not the full record. A missing fact is UNKNOWN. Check each clause of compound requirements independently. Do not generalize a narrow safeguard into broad security experience, a browser check into an automated test suite, or overlapping roles into extra years. Return no more than two citations per row and one short reasoning sentence.' : '') +
          '\nTransport binding: jobDescription is supplied as sourceLines. In jdQuote, select the jN source-line reference that contains the criterion. In evidence, select a tN truth reference and relation; do not reproduce a quote. The server resolves the chosen source line and canonical statement verbatim. These reference fields are constrained by the schema. Keep all substantive evaluation rules above.',
        input: JSON.stringify({
          canonicalTruths: truths.map((t, i) => ({ ...t, truthId: 't' + (i + 1) })),
          evaluationContext: context,
          jobDescription: { sourceLines },
        }),
        store: false,
        reasoning: { effort: 'low' },
        max_output_tokens: lookupOnly && !recovery ? 8192 : 12000,
        text: {
          format: {
            type: 'json_schema',
            name: 'canonical_jd_evaluation',
            strict: true,
            schema,
          },
        },
      };
      let requestBody = JSON.stringify(envelope);
      const budget = recovery ? 96_000 : 64_000;
      const encoder = new TextEncoder();
      if (lookupOnly && encoder.encode(requestBody).length > budget) {
        // Remove repeated field names, never posting text, guidance or evidence.
        // Keep explicit references and the same strict response schema.
        requestBody = JSON.stringify({
          ...envelope,
          instructions: envelope.instructions +
            '\nCompact input only: sourceLines rows are [id, text]. canonicalTruths rows are ' +
            '[truthId, statement, state, qualifications]. Use the same jN and tN references in the response.',
          input: JSON.stringify({
            canonicalTruths: truths.map((fact, i) =>
              ['t' + (i + 1), fact.statement, fact.state, fact.qualifications]),
            evaluationContext: context,
            jobDescription: { sourceLines: sourceLines.map(({ id, text }) => [id, text]) },
          }),
        });
        if (encoder.encode(requestBody).length > budget)
          throw new EvaluationUnavailable('lookup_prompt_budget');
      }
      if (lookupOnly && requested) throw new EvaluationUnavailable('lookup_call_budget');
      requested = true;
      const response = await transport('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(120000),
        body: requestBody,
      });
      const requestId = response.headers.get('x-request-id')?.slice(0, 100) ?? null;
      if (!response.ok) {
        const failure = (await response.json().catch(() => null)) as {
          error?: { code?: unknown };
        } | null;
        const code = failure?.error?.code;
        const metadata = {
          httpStatus: response.status,
          requestId,
          providerCode: typeof code === 'string' && /^[a-z0-9_-]{1,80}$/i.test(code) ? code : null,
          model,
        };
        await audit?.(metadata, null);
        throw new EvaluationUnavailable('provider_http', metadata);
      }
      let rawBody = '';
      let decoded: unknown;
      try {
        rawBody = new TextDecoder().decode(await boundedBytes(response.body, 2_000_000));
        decoded = JSON.parse(rawBody);
        if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded))
          throw new Error('Response shape');
      } catch {
        const metadata = { requestId, httpStatus: response.status, model };
        await audit?.(metadata, { unparsedResponse: rawBody });
        throw new EvaluationUnavailable('provider_response', metadata);
      }
      const body = decoded as {
        id?: string;
        status?: string;
        model?: string;
        incomplete_details?: { reason?: string };
        usage?: {
          input_tokens?: number;
          output_tokens?: number;
          total_tokens?: number;
          input_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number; cache_write_tokens_details?: { ttl_30m_tokens?: number; ttl_12h_tokens?: number } };
          output_tokens_details?: { reasoning_tokens?: number };
        };
        output?: { type: string; content?: { type: string; text?: string }[] }[];
      };
      const metadata = {
        requestId,
        httpStatus: response.status,
        model: body.model ?? model,
        responseId: body.id ?? null,
        status: body.status ?? 'missing',
        inputTokens: body.usage?.input_tokens ?? null,
        outputTokens: body.usage?.output_tokens ?? null,
        totalTokens: body.usage?.total_tokens ?? null,
        cachedInputTokens: body.usage?.input_tokens_details?.cached_tokens ?? null,
        cacheWriteTokens: body.usage?.input_tokens_details?.cache_write_tokens ?? null,
        cacheWrite30mTokens: body.usage?.input_tokens_details?.cache_write_tokens_details?.ttl_30m_tokens ?? null,
        cacheWrite12hTokens: body.usage?.input_tokens_details?.cache_write_tokens_details?.ttl_12h_tokens ?? null,
        reasoningTokens: body.usage?.output_tokens_details?.reasoning_tokens ?? null,
      };
      // Capture the paid response/usage before reference mapping, parsing or app validation.
      // Optional for the existing protected path; private public-attempt storage only.
      await audit?.(metadata, body);
      if (body.status !== 'completed' || body.model !== model)
        throw new EvaluationUnavailable('provider_incomplete', {
          ...metadata,
          status: body.status ?? 'missing',
          reason: body.incomplete_details?.reason ?? null,
          outputTokens: body.usage?.output_tokens ?? null,
        });
      const text = (body.output ?? [])
        .filter((o) => o.type === 'message')
        .flatMap((o) => o.content ?? [])
        .filter((c) => c.type === 'output_text')
        .map((c) => c.text ?? '')
        .join('');
      try {
        const parsed = JSON.parse(text) as {
          requirements?: { jdQuote: string; sourceLine?: number; evidence?: { truthId: string; quote?: string }[] }[];
        };
        // Preserve the exact validated reference. The verifier checks coverage and order
        // after lookup, including when multiple source IDs resolve to identical text.
        for (const r of parsed.requirements ?? []) {
          const passage = passages.get(r.jdQuote);
          if (!passage) throw new EvaluationUnavailable('jd_reference', metadata);
          if (requiredIds.length) r.sourceLine = Number(r.jdQuote.slice(1));
          r.jdQuote = passage;
          for (const e of r.evidence ?? []) {
            const id = references.get(e.truthId);
            if (!id) throw new EvaluationUnavailable('citation_reference', metadata);
            e.truthId = id;
            e.quote = truths.find((t) => t.truthId === id)!.statement;
          }
        }
        observations.set(parsed, metadata);
        return parsed;
      } catch (error) {
        if (error instanceof EvaluationUnavailable) throw error;
        throw new EvaluationUnavailable('provider_output', metadata);
      }
    },
  };
}

const screenshotInstructions =
  'Transcribe the job posting shown in these screenshots, in reading order, exactly as written: ' +
  'title, company, location, pay, description, responsibilities and qualifications. ' +
  'The screenshots may overlap; include repeated text only once. Leave out app and site chrome ' +
  '(navigation, buttons, ads, other job listings) and any person’s name, photo, profile or contact ' +
  'details. Do not summarize, explain or add anything. If no job posting is visible, reply exactly NO_JOB_POSTING.';
function base64(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
/** Reads job text out of screenshots for visitors who cannot copy it (for example LinkedIn on mobile). */
export function openAiScreenshotReader(key: string, model: string, transport: typeof fetch = fetch) {
  return async (images: { type: string; bytes: Uint8Array }[]): Promise<string> => {
    const response = await transport('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(90000),
      body: JSON.stringify({
        model,
        instructions: screenshotInstructions,
        input: [
          {
            role: 'user',
            content: images.map((image) => ({
              type: 'input_image',
              image_url: 'data:' + image.type + ';base64,' + base64(image.bytes),
              detail: 'high',
            })),
          },
        ],
        store: false,
        reasoning: { effort: 'low' },
        max_output_tokens: 8000,
      }),
    });
    if (!response.ok) {
      const failure = (await response.json().catch(() => null)) as {
        error?: { code?: unknown };
      } | null;
      const code = failure?.error?.code;
      throw new EvaluationUnavailable('provider_http', {
        httpStatus: response.status,
        providerCode: typeof code === 'string' && /^[a-z0-9_-]{1,80}$/i.test(code) ? code : null,
        model,
      });
    }
    const body = JSON.parse(
      new TextDecoder().decode(await boundedBytes(response.body, 2_000_000)),
    ) as { output?: { type: string; content?: { type: string; text?: string }[] }[] };
    return (body.output ?? [])
      .flatMap((item) => (item.type === 'message' ? (item.content ?? []) : []))
      .filter((part) => part.type === 'output_text')
      .map((part) => part.text ?? '')
      .join('\n');
  };
}
