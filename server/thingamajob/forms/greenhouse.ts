import type { Answer, Question } from './questions.ts';
interface Group {
  label: string;
  required: boolean;
  fields: { name: string; type: string; values?: { value: Answer; label: string }[] }[];
}
// The standard resume control also offers a paste-text alternative. Use the PDF only.
export function greenhouse(groups: Group[]): Question[] {
  return groups.flatMap((group) => {
    if (!group.fields.length) throw new Error('Missing Greenhouse field');
    const file = group.fields.find((f) => f.name === 'resume' && f.type === 'input_file');
    return (file ? group.fields.filter((f) => f.name !== 'resume_text') : group.fields).map(
      (f): Question => ({
        id: f.name,
        label: group.label,
        required: group.required,
        kind:
          f === file
            ? 'resume'
            : ['input_text', 'textarea'].includes(f.type)
              ? 'text'
              : f.type === 'multi_value_single_select'
                ? 'choice'
                : 'unsupported',
        optionLabels: f.values?.map((v) => v.label),
        options: f.values?.map((v) => v.value),
      }),
    );
  });
}
