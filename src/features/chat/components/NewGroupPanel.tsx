import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { FormField } from '../../../components/FormField';
import { useCreateConversationMutation } from '../chatApi';
import { UserSearch } from './NewChatPanel';

const groupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'At most 100 characters'),
  members: z
    .array(z.object({ _id: z.string(), username: z.string() }))
    .min(1, 'Add at least one member'),
});
type GroupForm = z.infer<typeof groupSchema>;

export function NewGroupPanel({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const [create] = useCreateConversationMutation();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<GroupForm>({ resolver: zodResolver(groupSchema), defaultValues: { name: '', members: [] } });

  const onSubmit = async ({ name, members }: GroupForm) => {
    try {
      const conv = await create({ type: 'group', name, members: members.map((m) => m._id) }).unwrap();
      onDone();
      navigate(`/c/${conv._id}`);
    } catch (err) {
      toast.error((err as { message?: string }).message ?? 'Failed to create group');
    }
  };

  return (
    <section className="panel" aria-label="New group">
      <h2>New group</h2>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField label="Group name" registration={register('name')} error={errors.name} />
        {/* Controller connects a custom (non-input) widget to the form. */}
        <Controller
          control={control}
          name="members"
          render={({ field, fieldState }) => (
            <div className="form-field">
              <span className="label">Members</span>
              {field.value.length > 0 && (
                <div className="chips">
                  {field.value.map((m) => (
                    <span key={m._id} className="chip">
                      {m.username}
                      <button
                        type="button"
                        aria-label={`Remove ${m.username}`}
                        onClick={() => field.onChange(field.value.filter((x) => x._id !== m._id))}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <UserSearch
                exclude={field.value.map((m) => m._id)}
                onPick={(u) => field.onChange([...field.value, { _id: u._id, username: u.username }])}
              />
              {fieldState.error && <span className="field-error">{fieldState.error.message}</span>}
            </div>
          )}
        />
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating...' : 'Create group'}
        </button>
      </form>
    </section>
  );
}
