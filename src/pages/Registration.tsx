import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserRound, Gavel, Mail, MessageCircle } from "lucide-react";
import { api } from "../services";
import type { Contact, LoginType } from "../types";

type Mode = "email" | "phone";

/** Login screen (route: /register). Log in with an email, or with a WhatsApp number (judges: email only).
 *  Admins can pick either type - the backend decides the role from the email. */
function Registration() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [userType, setUserType] = useState<LoginType>("Individual");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const chooseMode = (m: Mode) => {
    setMode(m);
    setError("");
    if (m === "phone") setUserType("Individual"); // judges log in with email
  };

  const handleContinue = async () => {
    let contact: Contact;
    if (mode === "email") {
      const value = email.trim();
      if (!value) return setError("Please enter your email address.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setError("Please enter a valid email address.");
      contact = { email: value };
    } else {
      if (!/^[6-9]\d{9}$/.test(phone)) return setError("Please enter a valid 10-digit mobile number.");
      contact = { phone };
    }

    setError("");
    setLoading(true);
    try {
      await api.sendOtp(contact, userType);
      sessionStorage.setItem("plaPendingLogin", JSON.stringify({ ...contact, userType }));
      navigate("/verify-otp");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Welcome to Flower Exhibition</h1>
        <p>{mode === "email" ? "Enter your email to continue." : "Enter your WhatsApp number to continue."}</p>

        <label>Continue with</label>
        <div className="login-mode">
          <button type="button" className={mode === "email" ? "selected" : ""} onClick={() => chooseMode("email")}>
            <Mail size={16} /> Email
          </button>
          <button type="button" className={mode === "phone" ? "selected" : ""} onClick={() => chooseMode("phone")}>
            <MessageCircle size={16} /> WhatsApp
          </button>
        </div>

        {mode === "email" ? (
          <>
            <label>Email Address</label>
            <div className="auth-input">
              <Mail size={18} />
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleContinue()}
              />
            </div>
          </>
        ) : (
          <>
            <label>WhatsApp Number</label>
            <div className="auth-input">
              <MessageCircle size={18} />
              <span className="auth-prefix">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => e.key === "Enter" && handleContinue()}
              />
            </div>
          </>
        )}

        <label>Select User Type</label>
        <div className="user-type-options">
          <button type="button" className={userType === "Individual" ? "selected" : ""} onClick={() => setUserType("Individual")}>
            <UserRound /> Individual
          </button>
          <button
            type="button"
            className={userType === "Judge" ? "selected" : ""}
            disabled={mode === "phone"}
            title={mode === "phone" ? "Judges log in with email" : undefined}
            onClick={() => setUserType("Judge")}
          >
            <Gavel /> Judge
          </button>
        </div>
        {mode === "phone" && <p className="login-hint">Judges log in with email.</p>}

        {error && <p className="error-message">{error}</p>}

        <button className="primary-button" onClick={handleContinue} disabled={loading}>
          {loading ? "Please wait…" : mode === "email" ? "Send OTP" : "Send OTP on WhatsApp"}
        </button>
      </div>
    </div>
  );
}

export default Registration;
