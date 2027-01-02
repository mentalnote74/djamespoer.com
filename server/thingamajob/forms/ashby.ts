import type { Question } from './questions.ts';
export function ashby(
  fields: { field: { path: string; type: string; title?: string }; isRequired: boolean }[],
): Question[] {
  return fields.map(({ field, isRequired }) => ({
    id: field.path,
    label: field.title || field.path,
    required: isRequired,
    kind:
      field.path === '_systemfield_resume' && field.type === 'File'
        ? 'resume'
        : field.type === 'Boolean'
          ? 'boolean'
          : field.type === 'Number'
            ? 'number'
            : ['String', 'Email', 'Phone', 'LongText', 'SocialLink'].includes(field.type)
              ? 'text'
              : 'unsupported',
  }));
}
