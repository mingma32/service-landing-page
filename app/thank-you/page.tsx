import type { Metadata } from 'next';
import Header from '@/components/Header';
import ThankYouStatus from '@/components/ThankYouStatus';
import { Check } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Thank You | Khumbu Nuru',
  robots: { index: false, follow: false },
};
const whatsapp = 'https://wa.me/917987638713?text=' + encodeURIComponent("Hi, I’m interested in the Lodge Money Leak Checklist and free billing and booking demo. What are the next steps?");

export default function ThankYou() {
  return <>
    <Header />
    <main className="thank-you thank-you-refined">
      <div className="success-icon"><Check size={28} /></div>
      <span className="eyebrow">YOUR NEXT STEP</span>
      <h1>You’re one step closer<br />to <span>a clearer picture.</span></h1>
      <div className="thank-you-video">
        <video controls preload="metadata" playsInline aria-label="A thank-you message from Khumbu Nuru">
          <source src="/videos/thank-you-message.mp4" type="video/mp4" />
          Your browser does not support embedded video. <a href="/videos/thank-you-message.mp4">Download the thank-you video</a>.
        </video>
      </div>
      <ThankYouStatus whatsapp={whatsapp} />
    </main>
    <footer>Khumbu Nuru I.T. Services</footer>
  </>;
}
