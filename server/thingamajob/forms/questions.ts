export type Answer = string | number | boolean;
export interface Question {
  id: string;
  label: string;
  required: boolean;
  kind: 'text' | 'boolean' | 'number' | 'choice' | 'resume' | 'unsupported';
  optionLabels?: readonly string[];
  options?: readonly Answer[];
}
export type Field = { id: string; label: string; value: Answer | Blob };

function approved(q: Question, value: Answer | undefined) {
  switch (q.kind) {
    case 'text':
      return typeof value === 'string' && !!value.trim();
    case 'boolean':
      return typeof value === 'boolean';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'choice':
      return (
        value !== undefined &&
        value !== null &&
        String(value).trim() !== '' &&
        q.options?.includes(value)
      );
    default:
      return false;
  }
}

export function match(
  questions: readonly Question[],
  answers: Readonly<Record<string, Answer>>,
  resume: Blob,
) {
  const fields: Field[] = [];
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const q of questions) {
    if (!q.id?.trim() || seen.has(q.id) || typeof q.required !== 'boolean')
      return { status: 'blocked', reason: 'invalid_form' } as const;
    seen.add(q.id);
    const value = Object.hasOwn(answers, q.id) ? answers[q.id] : undefined;
    if (q.kind === 'resume') {
      if (resume instanceof Blob && resume.size > 0)
        fields.push({ id: q.id, label: q.label, value: resume });
      else if (q.required) missing.push(q.id);
    } else if (value !== undefined && approved(q, value))
      fields.push({ id: q.id, label: q.label, value });
    else if (q.required || value !== undefined) missing.push(q.id);
  }
  if (missing.length) return { status: 'needs_answers', missing } as const;

  if (!questions.length || Object.keys(answers).some((key) => !seen.has(key)))
    return { status: 'blocked', reason: 'invalid_form' } as const;
  return { status: 'ready', fields } as const;
}
