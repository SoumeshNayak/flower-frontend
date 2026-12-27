import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services";
import { homeFor, useAuth } from "../auth/AuthContext";
import type { Contact, LoginType } from "../types";

/** Second step of login: the user enters the OTP that was sent to their email or WhatsApp. */
function VerifyOtp() {
  const navigate = useNavigate();
  const { signIn } = useAuth();

  const pending: { email?: string; phone?: string; userType: LoginType } | null = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("plaPendingLogin") || "null");
    } catch {
      return null;
    }
  })();
  const viaPhone = !!pending?.phone;

  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    if (!pending) return navigate("/register", { replace: true });
    if (!/^\d{6}$/.test(otp)) return setError("Please enter a valid 6-digit OTP.");

    setLoading(true);
    try {
      const contact: Contact = pending.phone ? { phone: pending.phone } : { email: pending.email ?? "" };
      const user = await api.verifyOtp(contact, otp, pending.userType);
      sessionStorage.removeItem("plaPendingLogin");
      signIn(pending.phone ? { ...user, phone: pending.phone } : user);
      navigate(homeFor(user.role), { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>{viaPhone ? "Verify Your Number" : "Verify Your Email"}</h1>
        {viaPhone ? (
          <p>Enter the OTP sent on WhatsApp to <strong>+91 {pending?.phone}</strong></p>
        ) : (
          <p>Enter the OTP sent to <strong>{pending?.email}</strong></p>
        )}

        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="Enter 6-digit OTP"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
        />

        {error && <p className="error-message">{error}</p>}

        <button className="primary-button" onClick={handleVerify} disabled={loading}>
          {loading ? "Verifying…" : "Verify OTP"}
        </button>
        <button className="secondary-button" onClick={() => navigate("/register")}>Back</button>
      </div>
    </div>
  );
}

export default VerifyOtp;
