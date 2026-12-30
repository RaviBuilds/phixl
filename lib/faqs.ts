// lib/faqs.ts
// ----------------------------------------------------------------------------
// Single source of truth for the homepage FAQ, so the rendered accordion and
// the FAQPage structured data can never disagree (Google requires the markup to
// match the visible content).
//
// Every answer is checked against actual behaviour: the free flow does not
// persist originals, results are stored so they can be downloaded, timings are
// the real observed range, and the watermark is honestly disclosed.
// ----------------------------------------------------------------------------

export interface Faq {
  question: string;
  answer: string;
}

export const faqs: Faq[] = [
  {
    question: "Can I restore a photo without creating an account?",
    answer:
      "Yes. You get one free restoration every 24 hours with no sign-up. Upload a photo, wait a couple of minutes, then download the result. Free restorations include a small Phixl watermark.",
  },
  {
    question: "What does the AI actually change?",
    answer:
      "Phixl inspects your upload and then repairs physical damage such as creases and scratches, rebuilds facial detail at high fidelity, and colourises the image only when the original has no real colour. Photos that are already in colour are not recolourised.",
  },
  {
    question: "Will it still look like the same person?",
    answer:
      "That is what the pipeline is tuned for. Face restoration runs at a high fidelity setting so it stays close to the original features, age and skin texture instead of generating a new, idealised face. AI restoration is still a reconstruction, so fine detail is an informed approximation rather than recovered truth — compare the result with your original before you rely on it.",
  },
  {
    question: "Do you keep my photo?",
    answer:
      "For free restorations your original is processed in memory and handed to our AI provider directly; it is not written to Phixl storage. The finished restoration is stored so you can download it. If you sign in, your uploads and results are saved to your account, and you can delete restored images from your gallery at any time.",
  },
  {
    question: "Are my photos used to train AI models?",
    answer:
      "No. We do not sell your images or add them to any training set. Restoration runs on hosted models through our AI provider, Replicate.",
  },
  {
    question: "How should I scan a photo for the best result?",
    answer:
      "Scan in full colour at around 600 DPI, even for black-and-white prints, and turn off your scanner's auto-enhance and dust-removal options — they interfere with the model's own repair. A sharp, well-lit phone photo of the print also works.",
  },
  {
    question: "How long does a restoration take?",
    answer:
      "Usually one to three minutes, because several models run one after another. Heavily damaged or very large scans can take longer. You can stay on the page — if it reloads, the restoration is picked back up.",
  },
  {
    question: "What does it cost after the free restoration?",
    answer:
      "Credits are one-time purchases with no subscription: $2.99 for 15 restorations. Credits remove the watermark, keep a gallery of your results, and do not expire.",
  },
];
