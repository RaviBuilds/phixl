// lib/faqs.ts
// ----------------------------------------------------------------------------
// Single source of truth for the FAQ, so the rendered accordion and the FAQPage
// structured data can never disagree (Google requires the markup to match the
// visible content). Every answer is checked against what the code does.
// ----------------------------------------------------------------------------
import { FREE_SIGNUP_CREDITS, PACKS, perPhoto, usd } from "@/lib/site";

export interface Faq {
  question: string;
  answer: string;
}

const [small, large] = PACKS;

export const faqs: Faq[] = [
  {
    question: "Is the Photo Lab really free? Is my photo uploaded?",
    answer:
      "Yes, it is free and there is no limit. The Photo Lab runs entirely in your browser, so your photo is opened on your own device and is never uploaded to us or anyone else. Close the tab and it is gone.",
  },
  {
    question: "What is the difference between the Photo Lab and AI restoration?",
    answer:
      "The Photo Lab adjusts what is already in the picture: contrast, colour casts, shadows, tone, crop and sharpness. AI restoration goes further. It repairs creases, scratches and tears, rebuilds faces and can colourise black-and-white photos. That needs powerful servers, so it uses credits.",
  },
  {
    question: "What does the AI actually change?",
    answer:
      "Phixl looks at your photo first and then runs only the steps it needs: repairing physical damage, rebuilding facial detail at high fidelity, and colourising only when the original has no real colour. Photos that are already in colour are not recolourised.",
  },
  {
    question: "Will it still look like the same person?",
    answer:
      "That is what the face step is tuned for: it runs at a high fidelity setting to stay close to the original features, age and skin texture instead of inventing an idealised face. AI restoration is still a reconstruction, so fine detail is an informed approximation. Compare the result with your original before you rely on it.",
  },
  {
    question: "What happens to my photo during AI restoration?",
    answer:
      "Your upload is stored briefly and sent to our AI provider, Replicate, to be processed. We delete your original upload as soon as the restoration finishes (or fails). The restored image stays in your gallery until you delete it. We do not use your photos to train AI models and we do not sell them.",
  },
  {
    question: `What do I get for free, and what does it cost after that?`,
    answer: `A new account includes ${FREE_SIGNUP_CREDITS} free AI restorations. Results made with free credits carry a Phixl watermark. Paid credits remove it: ${small.name} for ${usd(small.priceUsd)} (${perPhoto(small)} each) or ${large.name} for ${usd(large.priceUsd)} (${perPhoto(large)} each). There is no subscription and credits do not expire.`,
  },
  {
    question: "What if a restoration fails?",
    answer:
      "If a restoration fails or times out, the credit is returned to your account automatically. You are only charged for a restoration that finishes.",
  },
  {
    question: "How should I scan a photo for the best result?",
    answer:
      "Scan in full colour at around 600 DPI, even for black-and-white prints, and turn off your scanner's auto-enhance and dust-removal options. They interfere with the repair. A sharp, evenly lit phone photo of the print also works.",
  },
  {
    question: "How long does a restoration take?",
    answer:
      "Usually one to three minutes, because several models run one after another. Heavily damaged or very large scans can take longer.",
  },
];
