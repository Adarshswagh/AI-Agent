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
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreateCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCustomField || !newFieldLabel) return;

    setIsSubmitting(true);
    try {
      const key = newFieldKey
        ? newFieldKey.toLowerCase().replace(/[^a-z0-9_]/g, '_')
        : newFieldLabel.toLowerCase().replace(/[^a-z0-9_]/g, '_');

      await onAddCustomField({
        fieldKey: key,
        fieldLabel: newFieldLabel,
        fieldType: newFieldType,
        isRequired: newFieldRequired,
        description: newFieldDesc,
        displayOrder: fields.length + 1,
      });

      setIsModalOpen(false);
      setNewFieldKey('');
      setNewFieldLabel('');
      setNewFieldType('TEXT');
      setNewFieldDesc('');
      setNewFieldRequired(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 text-left">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Tag className="h-4 w-4 text-blue-400" />
            <span>Dynamic Industry Attributes</span>
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Schema attributes tailored automatically for this business vertical.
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
            Add Custom Field
          </Button>
        )}
      </div>

      {fields.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center">
          <p className="text-xs text-slate-500">No dynamic fields generated yet. Add your first custom attribute.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fields.map((field) => {
            const rawVal = values[field.fieldKey];
            const currentVal = rawVal !== undefined && rawVal !== null ? rawVal : field.defaultValue || '';

            return (
              <div
                key={field.fieldKey}
                className="relative rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 space-y-2 group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-200">{field.fieldLabel}</span>
                    {field.isRequired && <Badge variant="danger" size="sm">Required</Badge>}
                    <Badge variant="outline" size="sm">{field.fieldType}</Badge>
                  </div>

                  {!readOnly && onDeleteCustomField && field.id && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomField(field.id!)}
                      title="Delete custom field"
                      className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400 transition-opacity p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {field.description && <p className="text-[11px] text-slate-400">{field.description}</p>}

                {/* Input Controls Based on Field Type */}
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

                {(field.fieldType === 'CHECKBOX' || field.fieldType === 'BOOLEAN') && (
                  <label className="flex items-center gap-2.5 pt-1 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={readOnly}
                      checked={Boolean(currentVal)}
                      onChange={(e) => onChange(field.fieldKey, e.target.checked)}
                      className="rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-0"
                    />
                    <span className="flex items-center gap-1.5 font-medium">
                      <CheckSquare className="h-3.5 w-3.5 text-blue-400" />
                      <span>{field.fieldLabel} Active</span>
                    </span>
                  </label>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Custom Field Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create Custom Dynamic Field"
        description="Add a tenant-scoped attribute to extend your business data model."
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
            placeholder="auto-generated from label if blank"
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
              { label: 'URL / Link', value: 'URL' },
              { label: 'Calendar Date', value: 'DATE' },
              { label: 'Boolean (Yes/No)', value: 'BOOLEAN' },
            ]}
          />

          <Input
            label="Description / Helper Text"
            placeholder="Helpful guidance for the field"
            value={newFieldDesc}
            onChange={(e) => setNewFieldDesc(e.target.value)}
          />

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={newFieldRequired}
              onChange={(e) => setNewFieldRequired(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-0"
            />
            <span>Mark field as required</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Add Field
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

