import React, { useState } from 'react';
import { Plus, Trash2, Tag, DollarSign, Calendar, Link as LinkIcon, CheckSquare } from 'lucide-react';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Textarea';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Badge } from '../ui/Badge';

export interface DynamicField {
  id?: string;
  fieldKey: string;
  fieldLabel: string;
  fieldType: string;
  description?: string | null;
  isRequired?: boolean;
  defaultValue?: string | null;
  options?: Array<{ label: string; value: string }> | null;
  displayOrder?: number;
}

interface DynamicFormRendererProps {
  fields: DynamicField[];
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  onAddCustomField?: (field: DynamicField) => Promise<void>;
  onDeleteCustomField?: (fieldId: string) => Promise<void>;
  readOnly?: boolean;
}

export const DynamicFormRenderer: React.FC<DynamicFormRendererProps> = ({
  fields,
  values,
  onChange,
  onAddCustomField,
  onDeleteCustomField,
  readOnly = false,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState('TEXT');
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [newFieldDesc, setNewFieldDesc] = useState('');
  const [newFieldOptions, setNewFieldOptions] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreateCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCustomField || !newFieldLabel) return;

    setIsSubmitting(true);
    try {
      const key = newFieldKey
        ? newFieldKey.toLowerCase().replace(/[^a-z0-9_]/g, '_')
        : newFieldLabel.toLowerCase().replace(/[^a-z0-9_]/g, '_');

      const parsedOptions = ['SELECT', 'MULTI_SELECT', 'RADIO'].includes(newFieldType) && newFieldOptions.trim()
        ? newFieldOptions
            .split(',')
            .map((opt) => opt.trim())
            .filter(Boolean)
            .map((opt) => ({
              label: opt,
              value: opt.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
            }))
        : undefined;

      await onAddCustomField({
        fieldKey: key,
        fieldLabel: newFieldLabel,
        fieldType: newFieldType,
        isRequired: newFieldRequired,
        description: newFieldDesc,
        options: parsedOptions,
        displayOrder: fields.length + 1,
      });

      setIsModalOpen(false);
      setNewFieldKey('');
      setNewFieldLabel('');
      setNewFieldType('TEXT');
      setNewFieldDesc('');
      setNewFieldOptions('');
      setNewFieldRequired(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-zinc-900 dark:text-white flex items-center gap-2">
            <Tag className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
            <span>Business Attributes</span>
          </h4>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Schema fields tailored to your business industry.
          </p>
        </div>

        {!readOnly && onAddCustomField && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsModalOpen(true)}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            Add custom field
          </Button>
        )}
      </div>

      {fields.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            No attributes defined yet. Add your first custom field above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fields.map((field) => {
            const rawVal = values[field.fieldKey];
            const currentVal = rawVal !== undefined && rawVal !== null ? rawVal : field.defaultValue || '';

            return (
              <div
                key={field.fieldKey}
                className="relative rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-4 space-y-2 group"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">{field.fieldLabel}</span>
                    {field.isRequired && <Badge variant="danger" size="sm">Required</Badge>}
                    <Badge variant="outline" size="sm">{field.fieldType}</Badge>
                  </div>

                  {!readOnly && onDeleteCustomField && field.id && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomField(field.id!)}
                      title="Delete custom field"
                      className="sm:opacity-0 sm:group-hover:opacity-100 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition-opacity p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {field.description && <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{field.description}</p>}

                {field.fieldType === 'TEXT' && (
                  <Input
                    disabled={readOnly}
                    value={String(currentVal)}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                    placeholder={`Enter ${field.fieldLabel.toLowerCase()}`}
                  />
                )}

                {field.fieldType === 'TEXTAREA' && (
                  <Textarea
                    disabled={readOnly}
                    value={String(currentVal)}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                    placeholder={`Enter ${field.fieldLabel.toLowerCase()}`}
                    rows={2}
                  />
                )}

                {field.fieldType === 'NUMBER' && (
                  <Input
                    type="number"
                    disabled={readOnly}
                    value={String(currentVal)}
                    onChange={(e) => onChange(field.fieldKey, e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="0"
                  />
                )}

                {field.fieldType === 'CURRENCY' && (
                  <Input
                    type="number"
                    step="0.01"
                    disabled={readOnly}
                    value={String(currentVal)}
                    onChange={(e) => onChange(field.fieldKey, e.target.value === '' ? '' : Number(e.target.value))}
                    leftIcon={<DollarSign className="h-4 w-4" />}
                    placeholder="0.00"
                  />
                )}

                {field.fieldType === 'URL' && (
                  <Input
                    type="url"
                    disabled={readOnly}
                    value={String(currentVal)}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                    leftIcon={<LinkIcon className="h-4 w-4" />}
                    placeholder="https://..."
                  />
                )}

                {field.fieldType === 'DATE' && (
                  <Input
                    type="date"
                    disabled={readOnly}
                    value={String(currentVal)}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                    leftIcon={<Calendar className="h-4 w-4" />}
                  />
                )}

                {field.fieldType === 'SELECT' && (
                  <Select
                    disabled={readOnly}
                    value={String(currentVal)}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                    options={field.options || []}
                    placeholder="Select option..."
                  />
                )}

                {field.fieldType === 'MULTI_SELECT' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(field.options || []).map((opt) => {
                      const selectedList = Array.isArray(currentVal) ? (currentVal as string[]) : [];
                      const isChecked = selectedList.includes(opt.value);
                      return (
                        <label
                          key={opt.value}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-blue-600/10 border-blue-500 text-blue-600 dark:text-blue-400'
                              : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={readOnly}
                            checked={isChecked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...selectedList, opt.value]
                                : selectedList.filter((v) => v !== opt.value);
                              onChange(field.fieldKey, next);
                            }}
                            className="sr-only"
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                    {(field.options || []).length === 0 && (
                      <span className="text-[11px] text-zinc-400">No options configured</span>
                    )}
                  </div>
                )}

                {field.fieldType === 'RADIO' && (
                  <div className="flex flex-wrap gap-3 pt-1">
                    {(field.options || []).map((opt) => (
                      <label key={opt.value} className="inline-flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                        <input
                          type="radio"
                          name={`radio_${field.fieldKey}`}
                          disabled={readOnly}
                          checked={String(currentVal) === opt.value}
                          onChange={() => onChange(field.fieldKey, opt.value)}
                          className="border-zinc-300 dark:border-zinc-700 text-blue-600 focus:ring-0"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                    {(field.options || []).length === 0 && (
                      <span className="text-[11px] text-zinc-400">No options configured</span>
                    )}
                  </div>
                )}

                {(field.fieldType === 'CHECKBOX' || field.fieldType === 'BOOLEAN') && (
                  <label className="flex items-center gap-2 pt-1 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={readOnly}
                      checked={Boolean(currentVal)}
                      onChange={(e) => onChange(field.fieldKey, e.target.checked)}
                      className="rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-blue-600 focus:ring-0"
                    />
                    <span className="flex items-center gap-1.5 font-medium">
                      <CheckSquare className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      <span>{field.fieldLabel} Active</span>
                    </span>
                  </label>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add custom field"
        description="Extend your business configuration schema with a custom attribute."
      >
        <form onSubmit={handleCreateCustomField} className="space-y-4">
          <Input
            label="Field Label"
            placeholder="e.g. Return Policy Days, Warranty Period"
            required
            value={newFieldLabel}
            onChange={(e) => setNewFieldLabel(e.target.value)}
          />

          <Input
            label="Field Key (Optional)"
            placeholder="Auto-generated from label if blank"
            value={newFieldKey}
            onChange={(e) => setNewFieldKey(e.target.value)}
          />

          <Select
            label="Field Type"
            value={newFieldType}
            onChange={(e) => setNewFieldType(e.target.value)}
            options={[
              { label: 'Single Line Text', value: 'TEXT' },
              { label: 'Long Textarea', value: 'TEXTAREA' },
              { label: 'Numeric Quantity', value: 'NUMBER' },
              { label: 'Currency ($)', value: 'CURRENCY' },
              { label: 'Dropdown Select', value: 'SELECT' },
              { label: 'Multi-Select Tags', value: 'MULTI_SELECT' },
              { label: 'Radio Choice', value: 'RADIO' },
              { label: 'URL / Link', value: 'URL' },
              { label: 'Calendar Date', value: 'DATE' },
              { label: 'Boolean (Yes/No)', value: 'BOOLEAN' },
            ]}
          />

          {['SELECT', 'MULTI_SELECT', 'RADIO'].includes(newFieldType) && (
            <Input
              label="Choices (Comma-separated)"
              placeholder="e.g. Standard, Express, Overnight"
              required
              value={newFieldOptions}
              onChange={(e) => setNewFieldOptions(e.target.value)}
            />
          )}

          <Input
            label="Helper Text (Optional)"
            placeholder="Helpful guidance for this field"
            value={newFieldDesc}
            onChange={(e) => setNewFieldDesc(e.target.value)}
          />

          <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={newFieldRequired}
              onChange={(e) => setNewFieldRequired(e.target.checked)}
              className="rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-blue-600 focus:ring-0"
            />
            <span>Required field</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Add field
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
