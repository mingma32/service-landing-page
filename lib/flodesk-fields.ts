// Field definitions from the owner-supplied Flodesk HTML.
// Public form names are not credentials. Never invent a missing data-field key.
export const FLODESK_FORM_ID = "6b1e69efcaba4518ea96cb51";
export const FLODESK_FORM_ENDPOINT = `https://form.flodesk.com/forms/${FLODESK_FORM_ID}/submit`;

export const SIGNUP_FIELDS = [
  {
    "key": "name",
    "label": "Full Name",
    "required": true,
    "sourceName": "firstName"
  },
  {
    "key": "email",
    "label": "Active Email",
    "required": true,
    "sourceName": "email"
  },
  {
    "key": "phone",
    "label": "WhatsApp Number",
    "required": true,
    "sourceName": "fields.text"
  },
  {
    "key": "business",
    "label": "Business Name",
    "required": true,
    "sourceName": "fields.whatYouDoYourBusiness"
  },
  {
    "key": "url",
    "label": "Website or Facebook URL",
    "required": true,
    "sourceName": "fields.https"
  },
  {
    "key": "message",
    "label": "Anything You Want to Say",
    "required": false,
    "sourceName": "fields.tellUsAboutYourBillingOrBookingChallenge"
  }
] as const;

export type SignupFieldKey = (typeof SIGNUP_FIELDS)[number]["key"];

// The live embed uses rotating input names. Match its visible labels, leaving
// the native input names and every hidden anti-spam control untouched.
export function identifySignupField(label: string): SignupFieldKey | undefined {
  const text = label.toLowerCase().replace(/[^a-z]/g, "");
  if (text.includes("email")) return "email";
  if (text.includes("whatsapp") || text.includes("phone")) return "phone";
  if (text.includes("website") || text.includes("facebook") || /\burl\b/i.test(label)) return "url";
  if (["anything", "message", "question", "problem"].some(word => text.includes(word))) return "message";
  if (text.includes("business") || text.includes("lodge") || text.includes("hotel")) return "business";
  if (text.includes("name")) return "name";
  return undefined;
}
