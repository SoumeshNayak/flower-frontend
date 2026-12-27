// A phone-login user has no real email. The backend keeps a placeholder like 9876543210@phone.local for them.
// These helpers show that placeholder as a WhatsApp number.
const PHONE_DOMAIN = "@phone.local";

export const isPhoneEmail = (email: string) => email.toLowerCase().endsWith(PHONE_DOMAIN);

export const contactText = (email: string) =>
  isPhoneEmail(email) ? `+91 ${email.slice(0, email.indexOf("@"))} (WhatsApp)` : email;
