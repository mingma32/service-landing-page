"use client";
import { useEffect, useState } from "react";
import { RECEIPT_KEY } from "./FlodeskForm";
import { trackPendingConsultationLead } from "@/lib/meta-pixel";
import { ArrowUpRight, Check, Mail, MessageCircle, Clock3 } from "lucide-react";

export default function ThankYouStatus({ whatsapp }: { whatsapp: string }) {
  const [accepted, setAccepted] = useState(false);
  useEffect(() => {
    trackPendingConsultationLead();
    try {
      const timestamp = Number(sessionStorage.getItem(RECEIPT_KEY));
      const age = Date.now() - timestamp;
      setAccepted(timestamp > 0 && age >= 0 && age < 15 * 60 * 1000);
    } catch { /* Show neutral next steps when storage is unavailable. */ }
  }, []);
  return <section className="next-step-card" aria-labelledby="next-step-title">
    <div className="receipt-heading" role="status">
      <span className="receipt-check"><Check size={17} strokeWidth={2.5} aria-hidden="true" /></span>
      <span>{accepted ? "YOUR DETAILS ARE SAFELY WITH US" : "LET’S TAKE THE NEXT STEP"}</span>
    </div>
    <h2 id="next-step-title">A little clarity.<br /><span>A great place to start.</span></h2>
    <p className="receipt-intro">{accepted ? "Thank you for telling us about your business." : "Ready for a simpler way to manage your lodge?"} Here’s what comes next.</p>
    <div className="next-step-options">
      <article className="inbox-step">
        <div className="step-card-top"><span className="next-step-icon"><Mail size={22} aria-hidden="true" /></span><span className="step-count">01 / YOUR INBOX</span></div>
        <h3>Keep an eye on your inbox.</h3>
        <p>Check for your next steps. If you receive a confirmation email, just tap the link inside.</p>
        <span className="inbox-hint">Nothing yet? Try Spam or Promotions.</span>
      </article>
      <a className="whatsapp-step" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Message us on WhatsApp to arrange your free demo (opens in a new tab)">
        <div className="step-card-top"><span className="next-step-icon"><MessageCircle size={23} aria-hidden="true" /></span><span className="step-count">02 / LET’S TALK</span><ArrowUpRight className="whatsapp-arrow" size={21} aria-hidden="true" /></div>
        <h3>Your lodge.<br />A simpler way forward.</h3>
        <p>Ask for your checklist and arrange your free, personal system demo.</p>
        <span className="whatsapp-action">Let’s chat on WhatsApp <ArrowUpRight size={17} aria-hidden="true" /></span>
      </a>
    </div>
    <p className="receipt-footer"><Clock3 size={14} aria-hidden="true" /><span>A free 20-minute demo. A conversation focused on your business.</span></p>
  </section>;
}
