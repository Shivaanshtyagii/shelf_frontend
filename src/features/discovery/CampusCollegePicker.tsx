import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, message } from "@/lib/api";
import { Feedback } from "@/ui/Feedback";
import { CollegeField } from "@/features/account/profile/CollegeField";
import { usePersonalProfile } from "@/features/account/profile/usePersonalProfile";
import type { Profile } from "@/features/account/model";

export function CampusCollegePicker({ onSaved }: { onSaved: () => void }) {
  const { profile, error } = usePersonalProfile();
  const dialog = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<{ name: string; code: string }>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!profile || !choice?.code || busy) return;
    setBusy(true);
    try {
      await api<Profile>("/account/profile", { method: "PUT", body: {
        ...profile, collegeName: choice.name, collegeCode: choice.code,
      } });
      dialog.current?.close();
      onSaved();
    } catch (err) { setNotice(message(err)); }
    finally { setBusy(false); }
  }

  return <section className="panel stack">
    <button onClick={() => dialog.current?.showModal()}>Choose your college</button>
    <dialog ref={dialog} className="panel verification-dialog" aria-label="Choose your college">
      <form className="stack" onSubmit={save}>
        <h2>Choose your college</h2>
        <p>Choose a suggestion to save it to your profile and see your campus listings.</p>
        <CollegeField name={choice?.name ?? profile?.collegeName ?? ""} code={choice?.code ?? ""}
          onChange={(name, code) => setChoice({ name, code })} />
        {(error || notice) && <Feedback error>{error || notice}</Feedback>}
        <div className="row"><button disabled={!profile || !choice?.code || busy}>Save college</button>
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Close</button></div>
      </form>
    </dialog>
  </section>;
}
