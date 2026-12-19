"use client";

import { ApiRoutes } from "@wizzapp/shared";
import type { AdminCoachRow, AdminTraineeRow } from "@wizzapp/shared";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorNote, Loading } from "@/components/ui/Feedback";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { ApiError, api } from "@/lib/api";
import { useApi } from "@/lib/useApi";

/**
 * Moving a trainee to a different coach.
 *
 * The dialog is explicit about what travels and what does not, because this is
 * the one admin action with a consequence the operator cannot see from the
 * list: the trainee's whole history follows them, and so does the programme
 * their current coach wrote, which the new coach inherits and can change.
 * Silently clearing it would lose the trainee's week; saying nothing would let
 * an operator discover it from a confused coach.
 *
 * Only live coaches are offered. A suspended coach cannot sign in, so moving
 * someone onto them strands the trainee — the API refuses it, and the list
 * here should not have invited the attempt in the first place.
 */
export function ReassignDialog({
  trainee,
  onClose,
  onMoved,
}: {
  trainee: AdminTraineeRow | null;
  onClose: () => void;
  onMoved: () => void;
}) {
  const { notify } = useToast();
  const [coachId, setCoachId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = trainee !== null;

  const coaches = useApi<AdminCoachRow[]>(
    (signal) =>
      open
        ? api.get<AdminCoachRow[]>(ApiRoutes.admin.coaches, undefined, signal)
        : Promise.resolve([]),
    [open],
  );

  // The coach they are already with is not a destination.
  const options = useMemo(
    () => (coaches.data ?? []).filter((coach) => coach.id !== trainee?.coachId),
    [coaches.data, trainee?.coachId],
  );

  function close() {
    setCoachId("");
    setError(null);
    onClose();
  }

  async function submit() {
    if (!trainee || !coachId) return;

    setSaving(true);
    setError(null);
    try {
      await api.post(ApiRoutes.admin.traineeCoach(trainee.id), { coachId });
      notify("تم نقل المتدرب");
      setCoachId("");
      onMoved();
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "تعذّر نقل المتدرب",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={trainee ? `نقل ${trainee.name}` : "نقل متدرب"}
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={saving}>
            إلغاء
          </Button>
          <Button
            variant="accent"
            onClick={submit}
            loading={saving}
            disabled={!coachId}
          >
            انقل المتدرب
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <ErrorNote message={error} />}

        {trainee && (
          <p className="text-[14px] leading-relaxed text-text-muted">
            {trainee.name} حاليًا مع {trainee.coachName}.
          </p>
        )}

        {coaches.loading ? (
          <Loading />
        ) : coaches.error ? (
          <ErrorNote message={coaches.error.message} onRetry={coaches.reload} />
        ) : options.length === 0 ? (
          <p className="text-[14px] leading-relaxed text-text-muted">
            لا يوجد مدرب آخر نشط على المنصة. أضف مدربًا أولًا.
          </p>
        ) : (
          <Select
            label="المدرب الجديد"
            value={coachId}
            onChange={(event) => setCoachId(event.target.value)}
          >
            <option value="">اختر مدربًا…</option>
            {options.map((coach) => (
              <option key={coach.id} value={coach.id}>
                {coach.name}
              </option>
            ))}
          </Select>
        )}

        <div className="rounded-[12px] bg-surface-alt px-4 py-3.5 text-[13.5px] leading-relaxed text-text-muted">
          <p className="mb-1.5 font-bold text-text">ما الذي يحدث بالضبط:</p>
          <ul className="flex list-inside list-disc flex-col gap-1">
            <li>
              سجلّاته اليومية وتمارينه ومراجعاته كلها تنتقل معه — لا يضيع شيء.
            </li>
            <li>
              برنامجه الحالي وخطته الغذائية يبقيان كما هما، والمدرب الجديد
              يرثهما ويمكنه تعديلهما.
            </li>
            <li>المدرب القديم لا يعود يرى ملفه.</li>
            <li>يُحفظ الإجراء باسمك في سجل الإجراءات.</li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}
