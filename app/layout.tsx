import type { Metadata } from 'next';
import Script from 'next/script';
import { META_PIXEL_BASE_CODE, META_PIXEL_ID } from '@/lib/meta-pixel';
import './globals.css';
export const metadata: Metadata = {
 metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://khumbu-lodge-checklist.sandrarobertsa810.chatgpt.site'),
 title: 'Khumbu Lodge Owners | Free Money Leak Checklist',
 description: 'Check your lodge’s billing, bookings and daily cash. Explore a free Nepali and English checklist and a 20-minute system demo with Khumbu Nuru I.T. Services.',
 openGraph: { title: 'A clearer picture of your lodge’s money.', description: 'Free Lodge Money Leak Checklist + 20-minute demo for Khumbu lodge and hotel owners.', images: [{url:'/logo.png',width:2048,height:683}],type:'website',locale:'en_US',alternateLocale:['ne_NP'] },
 twitter: {card:'summary',title:'Free Lodge Money Leak Checklist',description:'For lodge and hotel owners in Khumbu.'}
};
export default function RootLayout({children}:{children:React.ReactNode}) {
 return <html lang="en">
  <head><Script id="meta-pixel" strategy="beforeInteractive" dangerouslySetInnerHTML={{__html: META_PIXEL_BASE_CODE}} /></head>
  <body>
   <noscript><img height="1" width="1" alt="" style={{display:'none'}} src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`} /></noscript>
   {children}
  </body>
 </html>
}
