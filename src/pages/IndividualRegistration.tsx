import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import CategoryPicker from "../components/CategoryPicker";
import Modal from "../components/Modal";
import { api } from "../services";
import { useAuth } from "../auth/AuthContext";
import { contactText, isPhoneEmail } from "../contact";
import { classesFor, itemsFor, labelOf } from "../data/categories";
import { DECLARATION_TEXT, FEE_PER_ENTRY } from "../config";
import type { ParticipantType, PaymentMethod, Registration } from "../types";

const EMPTY = { participantType: "INDIVIDUAL" as ParticipantType, name: "", contactPerson: "", mobile: "", telephone: "", address: "" };
type Errors = Partial<Record<"name" | "mobile" | "email" | "address" | "entries" | "declaration", string>>;

function IndividualRegistration() {
  const { user } = useAuth();
  const email = user?.email ?? "";

  const [form, setForm] = useState(EMPTY);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [accepted, setAccepted] = useState(false);
  const [payment, setPayment] = useState<PaymentMethod>("ONLINE");
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [existing, setExisting] = useState<Registration | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  // entry fee of an institution: the server decides it (ORG_FEE_PAISE); config.ts is only the fallback
  const [orgFee, setOrgFee] = useState<number>(FEE_PER_ENTRY.INSTITUTION);
  const [confirmOpen, setConfirmOpen] = useState(false); // "check your details" dialog before sending

  useEffect(() => {
    Promise.all([
      api.getMyRegistration().then((r) => setExisting(r)).catch(() => undefined),
      api.getOrgFee().then((fee) => setOrgFee(fee)).catch(() => undefined),
    ]).finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const toggle = (code: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  // switching the type drops the selected items that the other type cannot enter
  useEffect(() => {
    const allowed = new Set(itemsFor(form.participantType).map((i) => i.code));
    setSelected((prev) => (prev.size && [...prev].some((c) => !allowed.has(c)) ? new Set([...prev].filter((c) => allowed.has(c))) : prev));
  }, [form.participantType]);

  const count = selected.size;
  const rate = form.participantType === "INDIVIDUAL" ? FEE_PER_ENTRY.INDIVIDUAL : orgFee;
  const total = rate * count;

  const validate = (): Errors => {
    const e: Errors = {};
    if (!form.name.trim()) e.name = "Name is required.";
    if (!/^\d{10}$/.test(form.mobile)) e.mobile = "Enter a valid 10-digit mobile number.";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Enter a valid email address.";
    if (!form.address.trim()) e.address = "Postal address is required.";
    if (count === 0) e.entries = "Select at least one competition entry.";
    if (!accepted) e.declaration = "Please accept the exhibitor declaration.";
    return e;
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    const errs = validate();
    setErrors(errs);
    setServerError("");
    if (Object.keys(errs).length) {
      setTimeout(() => document.querySelector(".pl-error")?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
      return;
    }
    setConfirmOpen(true); // the participant checks everything first; sendRegistration runs on "Confirm"
  };

  const sendRegistration = async () => {
    setSubmitting(true);
    try {
      const reg = await api.submitRegistration({
        ...form,
        name: form.name.trim(),
        email,
        entryCodes: itemsFor(form.participantType).filter((i) => selected.has(i.code)).map((i) => i.code),
        paymentMethod: total > 0 ? payment : "NONE",
        declarationAccepted: accepted,
      });
      setConfirmOpen(false);
      setExisting(reg);
      setJustSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setConfirmOpen(false);
      setServerError(e instanceof Error ? e.message : "Could not submit the registration.");
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setForm(EMPTY); setSelected(new Set());
    setAccepted(false); setPayment("ONLINE"); setErrors({}); setServerError("");
  };

  if (loading) return <div className="pl-page"><div className="pl-container narrow"><p className="pl-muted">Loading…</p></div></div>;

  if (existing) return <Confirmation reg={existing} justSubmitted={justSubmitted} />;

  const err = (k: keyof Errors) => (errors[k] ? <span className="pl-error">{errors[k]}</span> : null);

  return (
    <div className="pl-page">
      <div className="pl-container narrow">
        <form className="pl-card" onSubmit={handleSubmit} noValidate>
          <h1 className="pl-title">Enter your registration details</h1>
          <p className="pl-muted">Complete the form and select all competition entries.</p>
          <span className="pl-badge">Online registration</span>

          <div className="pl-grid">
            <div className="pl-field">
              <label htmlFor="ptype">Participant type *</label>
              <select id="ptype" value={form.participantType} onChange={(e) => set("participantType", e.target.value as ParticipantType)}>
                <option value="INDIVIDUAL">Individual</option>
                <option value="INSTITUTION">Institution &amp; Nursery</option>
              </select>
            </div>

            <div className="pl-field">
              <label htmlFor="name">Name of grower / institution *</label>
              <input id="name" placeholder="Enter full name / institution name" value={form.name} onChange={(e) => set("name", e.target.value)} />
              {err("name")}
            </div>

            <div className="pl-field">
              <label htmlFor="contact">Contact person &amp; designation</label>
              <input id="contact" placeholder="Contact person name and designation" value={form.contactPerson} onChange={(e) => set("contactPerson", e.target.value)} />
            </div>

            <div className="pl-field">
              <label htmlFor="mobile">Mobile number *</label>
              <input id="mobile" inputMode="numeric" maxLength={10} placeholder="10-digit mobile number" value={form.mobile} onChange={(e) => set("mobile", e.target.value.replace(/\D/g, ""))} />
              {err("mobile")}
            </div>

            <div className="pl-field">
              <label htmlFor="email">{isPhoneEmail(email) ? "WhatsApp number" : "Email address"}</label>
              <input id="email" type={isPhoneEmail(email) ? "text" : "email"} value={contactText(email)} readOnly className="pl-readonly" />
              {err("email")}
            </div>

            <div className="pl-field">
              <label htmlFor="tel">Telephone number</label>
              <input id="tel" inputMode="tel" placeholder="Landline (optional)" value={form.telephone} onChange={(e) => set("telephone", e.target.value)} />
            </div>

            <div className="pl-field pl-span">
              <label htmlFor="address">Postal address *</label>
              <textarea id="address" rows={3} placeholder="Full address" value={form.address} onChange={(e) => set("address", e.target.value)} />
              {err("address")}
            </div>
          </div>

          <hr className="pl-hr" />

          <h2 className="pl-subtitle">Competition categories</h2>
          <p className="pl-muted">Choose the section applicable to your registration type. You may select multiple entries.</p>

          <CategoryPicker
            type={form.participantType}
            selected={selected}
            onToggle={toggle}
            onClear={() => setSelected(new Set())}
          />
          {err("entries")}

          <div className="pl-declaration">
            <p><b>Exhibitor declaration:</b> {DECLARATION_TEXT}</p>
            <label className="pl-check">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span>I agree to the declaration above.</span>
            </label>
            {err("declaration")}
          </div>

          <h2 className="pl-subtitle">Registration payment</h2>
          {rate === 0 ? (
            <p className="pl-muted">Registration is free for individuals, however many entries you select.</p>
          ) : (
            <p className="pl-muted">₹{rate} per selected competition entry for Institutions/Nurseries.</p>
          )}

          <div className="pl-total">
            <div>
              <b>{count} {count === 1 ? "entry" : "entries"} × ₹{rate}</b>
              <small>Entry fee</small>
            </div>
            <strong>Total: ₹{total}</strong>
          </div>

          {total > 0 && (
            <div className="pl-field">
              <label htmlFor="pay">Payment method</label>
              <select id="pay" value={payment} onChange={(e) => setPayment(e.target.value as PaymentMethod)}>
                <option value="ONLINE">Online payment (Razorpay)</option>
                <option value="OFFLINE">Pay offline at the venue</option>
              </select>
            </div>
          )}

          {serverError && <p className="pl-error pl-banner">{serverError}</p>}

          <div className="pl-actions">
            <button type="submit" className="pl-btn primary" disabled={submitting}>{submitting ? "Submitting…" : "Submit registration"}</button>
            <button type="button" className="pl-btn ghost" onClick={reset}>Reset form</button>
          </div>
        </form>
      </div>

      {confirmOpen && (
        <Modal title="Please check your details" onClose={() => !submitting && setConfirmOpen(false)}>
          <p className="pl-muted">Check everything before you {total > 0 && payment === "ONLINE" ? "pay" : "submit"}. You can go back and edit.</p>
          <dl className="pl-summary">
            <div><dt>Participant type</dt><dd>{form.participantType === "INDIVIDUAL" ? "Individual" : "Institution & Nursery"}</dd></div>
            <div><dt>{form.participantType === "INDIVIDUAL" ? "Name" : "Institution name"}</dt><dd>{form.name.trim()}</dd></div>
            {form.participantType === "INSTITUTION" && form.contactPerson.trim() && <div><dt>Contact person</dt><dd>{form.contactPerson.trim()}</dd></div>}
            <div><dt>{isPhoneEmail(email) ? "WhatsApp number" : "Email"}</dt><dd>{contactText(email)}</dd></div>
            <div><dt>Mobile</dt><dd>{form.mobile}</dd></div>
            {form.telephone.trim() && <div><dt>Telephone</dt><dd>{form.telephone.trim()}</dd></div>}
            <div><dt>Address</dt><dd>{form.address.trim()}</dd></div>
          </dl>
          <h3 className="pl-subtitle small">Selected categories ({count})</h3>
          {classesFor(form.participantType)
            .map((c) => ({ ...c, items: c.items.filter((i) => selected.has(i.code)) }))
            .filter((c) => c.items.length > 0)
            .map((c) => (
              <div key={c.letter}>
                <b>Class {c.letter} · {c.title}</b>
                <ul className="pl-entry-list">
                  {c.items.map((i) => (
                    <li key={i.code}><span className="code">{i.code.replace("/", " / ")}</span>{i.label}</li>
                  ))}
                </ul>
              </div>
            ))}
          {total > 0 && (
            <div className="pl-total">
              <div><b>{count} {count === 1 ? "entry" : "entries"} × ₹{rate}</b><small>Entry fee</small></div>
              <strong>Total: ₹{total}</strong>
            </div>
          )}
          <div className="pl-actions">
            <button type="button" className="pl-btn ghost" onClick={() => setConfirmOpen(false)} disabled={submitting}>Go back and edit</button>
            <button type="button" className="pl-btn primary" onClick={sendRegistration} disabled={submitting}>
              {submitting ? "Please wait…" : total > 0 && payment === "ONLINE" ? `Confirm and pay ₹${total}` : "Confirm and submit"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Confirmation({ reg, justSubmitted }: { reg: Registration; justSubmitted: boolean }) {
  return (
    <div className="pl-page">
      <div className="pl-container narrow">
        <div className="pl-card">
          <div className="pl-success">
            <CheckCircle2 size={34} />
            <div>
              <h1 className="pl-title">{justSubmitted ? "Registration submitted" : "Your registration"}</h1>
              <p className="pl-muted">Keep your token number. It identifies your entries during judging.</p>
            </div>
          </div>

          <div className="pl-token-box">
            <span>Your token number</span>
            <strong className="pl-token">{reg.tokenNumber}</strong>
            <small>Registered with {contactText(reg.email)}</small>
          </div>

          <dl className="pl-summary">
            <div><dt>Participant type</dt><dd>{reg.participantType === "INDIVIDUAL" ? "Individual" : "Institution & Nursery"}</dd></div>
            <div><dt>Name</dt><dd>{reg.name}</dd></div>
            {reg.contactPerson && <div><dt>Contact person</dt><dd>{reg.contactPerson}</dd></div>}
            <div><dt>Mobile</dt><dd>{reg.mobile}</dd></div>
            <div><dt>Email</dt><dd>{contactText(reg.email)}</dd></div>
            <div><dt>Address</dt><dd>{reg.address}</dd></div>
            <div><dt>Amount</dt><dd>₹{reg.amount}{reg.amount > 0 && reg.paymentMethod !== "NONE" ? ` · ${reg.paymentMethod === "ONLINE" ? "Online (paid)" : "Offline"}` : ""}</dd></div>
          </dl>

          <h2 className="pl-subtitle">Entries ({reg.entryCodes.length})</h2>
          <ul className="pl-entry-list">
            {reg.entryCodes.map((code) => (
              <li key={code}><span className="code">{code.replace("/", " / ")}</span>{labelOf(code, reg.participantType)}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default IndividualRegistration;
