/**
 * Where each founder fact comes from: the public pages that state it. Checked on VERIFIED_AT.
 * A test fails if a fact in startups.ts has no source here, so unsourced facts cannot be added.
 * `npm run verify:facts` fetches these pages again and confirms they still say it.
 */
export const VERIFIED_AT = "2026-12-06";

type Sources = Record<string, string[]>;

const YC = (slug: string) => `https://www.ycombinator.com/founders/${slug}`;
const MC_RAZORPAY = "https://moneycontrol.com/news/business/markets/razorpay-success-story-from-100-bank-rejections-to-rs-70000-crore-company-how-harshil-mathur-and-shashank-kumar-built-a-fintech-giant-14010420.html";
const MC_SHASHANK = "https://moneycontrol.com/news/business/markets/left-microsoft-job-built-rs-4000-crore-razorpay-shashank-kumar-journey-from-software-developer-to-entrepreneur-microsoft-layoffs-employees-buyouts-14061353.html";
const HT_RAZORPAY = "https://hindustantimes.com/trending/youngest-indian-billionaires-on-hurun-rich-list-2024-razorpay-founders-harshil-mathur-and-shashank-kumar-101724922046909.html";
const BHAVISH_FOUNDERNATION = "https://thefoundernation.com/bhavish-aggarwal-ola-founder-story";
const FI_TC = "https://techcrunch.com/2020/01/12/former-google-pay-execs-epifi-raises-13-2m-neo-banking-india/";
const SKYROOT_NDTV = "https://ndtv.com/india-news/vikram-1-pawan-kumar-chandana-naga-bharath-daka-meet-the-ex-isro-scientists-whose-skyroot-sent-vikram-1-into-orbit-11788797";
const SKYROOT_WIKI = "https://en.wikipedia.org/wiki/Skyroot_Aerospace";
const BROWSERSTACK = ["https://en.wikipedia.org/wiki/BrowserStack", "https://acr.iitbombay.org/browserstack-co-founders-pledge-rs-100-crore-to-transform-student-living-at-iit-bombay/"];
const MEESHO = ["https://en.wikipedia.org/wiki/Meesho", "https://forbesindia.com/article/30-under-30-2018/vidit-aatrey-sanjeev-barnwal-redefining-distribution-with-meesho/49381/1"];
const ZEPTO = ["https://en.wikipedia.org/wiki/Zepto_(company)", "https://www.ndtv.com/world-news/at-ndtv-world-summit-zepto-ceo-aadit-palicha-shares-story-behind-dropping-out-of-stanford-to-build-company-6837966", "https://forbes.com/sites/stevenli1/2022/10/10/they-raised-360-million-after-dropping-out-of-stanford-and-built-a-grocery-delivery-app-now-worth-900-million"];
const ATHER = ["https://timesofindia.indiatimes.com/business/startups/people/ather-energy-tarun-swapnil/articleshow/55130248.cms", "https://forbesindia.com/thirtyprofile2018/tarun-mehta--swapnil-jain/1679/57", "https://forbes.com/sites/abehal/2019/09/30/under-30-alumni-ather-energy-powers-india-with-electric-scooters"];
const PIXXEL = ["https://en.wikipedia.org/wiki/Pixxel", "https://yourstory.com/2022/04/spacetech-pixxel-launch-hyperspectral-satellite"];

export const PROVENANCE: Record<string, Sources> = {
  "Harshil Mathur": { "IIT Roorkee": [YC("harshil-mathur"), HT_RAZORPAY], Schlumberger: [MC_RAZORPAY] },
  "Shashank Kumar": { "IIT Roorkee": [MC_SHASHANK, HT_RAZORPAY], Microsoft: [MC_SHASHANK, MC_RAZORPAY] },
  "Kunal Shah": { FreeCharge: ["https://timesofindia.indiatimes.com/business/international-business/who-is-kunal-shah-cred-founder-set-to-become-whatsapps-next-global-ceo/articleshow/131914043.cms", "https://www.meta.com/about/leadership/kunal-shah/"] },
  "Lalit Keshre": { "IIT Bombay": ["https://acr.iitbombay.org/awards/mr-lalit-keshre/", YC("lalit-keshre")], Flipkart: ["https://acr.iitbombay.org/awards/mr-lalit-keshre/", YC("lalit-keshre")] },
  "Harsh Jain": { Flipkart: ["https://indiatoday.in/business/story/who-is-groww-founder-lalit-keshre-india-new-billionaire-ipo-farmer-son-madhya-pradesh-2821180-2025-11-17", "https://forbesindia.com/article/take-one-big-story-of-the-day/how-four-exflipsters-built-groww-into-a-unicorn/70003/1"] },
  "Jitendra Gupta": {
    "Citrus Pay": ["https://economictimes.indiatimes.com/tech/funding/jupiter-secures-15-million-from-existing-investors-valuation-remains-flat-at-600-million/printarticle/124908900.cms", "https://jupiter.money/team"],
    PayU: ["https://yourstory.com/2021/07/fintech-veteran-jitendra-gupta-jupiter-neobank-disrupt-banking"],
  },
  "Sujith Narayanan": { "Google Pay": [FI_TC, "https://fi.money/teams"], Google: [FI_TC, "https://fi.money/teams"] },
  "Sumit Gwalani": { "Google Pay": [FI_TC, "https://fi.money/teams"], Google: [FI_TC, "https://fi.money/teams"] },
  "Ritesh Arora": { "IIT Bombay": BROWSERSTACK },
  "Nakul Aggarwal": { "IIT Bombay": [...BROWSERSTACK, "https://browserstack.com/company/leadership/nakul-aggarwal"] },
  "Bhavish Aggarwal": {
    "IIT Bombay": ["https://acr.iitbombay.org/awards/mr-bhavish-aggarwal", BHAVISH_FOUNDERNATION],
    Ola: [BHAVISH_FOUNDERNATION, "https://globalcoverstory.com/articles/bhavish-aggarwal-ola-electric"],
    Microsoft: [BHAVISH_FOUNDERNATION, "https://globalcoverstory.com/articles/bhavish-aggarwal-ola-electric"],
  },
  "Vidit Aatrey": { "IIT Delhi": MEESHO },
  "Sanjeev Barnwal": { "IIT Delhi": MEESHO },
  "Aadit Palicha": { "Stanford University": ZEPTO },
  "Kaivalya Vohra": { "Stanford University": ZEPTO },
  "Tarun Mehta": { "IIT Madras": ATHER },
  "Swapnil Jain": { "IIT Madras": [...ATHER, "https://acr.iitm.ac.in/iitm_news_repository/techie-tuesday-its-all-about-logic-and-building-something-you-can-use-athers-swapnil-jain-on-smart-evs"] },
  "Awais Ahmed": { "BITS Pilani": PIXXEL },
  "Kshitij Khandelwal": { "BITS Pilani": PIXXEL },
  "Pawan Kumar Chandana": { "IIT Kharagpur": [SKYROOT_NDTV, "https://hindustantimes.com/education/success-stories/iit-kharagpur-alumnus-pawan-kumar-chandana-named-in-time100-next-know-his-journey-from-isro-to-skyroot-101791190455509.html"], ISRO: [SKYROOT_NDTV, SKYROOT_WIKI] },
  "Naga Bharath Daka": { "IIT Bombay": ["https://indiatoday.in/education-today/news/story/pawan-chandana-skyroot-aerospace-journey-51-maths-indias-biggest-private-rocket-plant-2928865-2026-07-18"], ISRO: [SKYROOT_NDTV, SKYROOT_WIKI] },
};
