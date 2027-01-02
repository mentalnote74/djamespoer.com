import type { Answer, Question } from './questions.ts';
// Use only the exact visible controls recorded from the hosted form.
// Public posting metadata alone does not describe an employer's questions.
export function lever(
  controls: { name: string; label: string; required: boolean; type: string; options?: Answer[] }[],
): Question[] {
  return controls.map(({ name, label, required, type, options }) => ({
    id: name,
    label,
    required,
    options,
    kind:
      name === 'resume' && type === 'file'
        ? 'resume'
        : ['text', 'email', 'tel', 'url', 'textarea'].includes(type)
          ? 'text'
          : type === 'number'
            ? 'number'
            : ['select', 'radio'].includes(type)
              ? 'choice'
              : type === 'checkbox'
                ? 'boolean'
                : 'unsupported',
  }));
}
