export const copy = {
  en: {
    h1: 'Draft notice to the district officer',
    lead: 'Every figure comes from the dashboard. Read and edit the letter, then send it the usual way: nothing is sent from here.',
    by: (b: string) => (b === 'rules' ? 'Wording: fixed template.' : `Wording polished by AI (${b}); its figures were checked against the template's.`),
    label: 'Letter (you can edit it)', copy: 'Copy', copied: 'Copied', print: 'Print', loading: 'Drafting…',
    back: '← Back to mandi watch',
    noSale: 'Open a draft notice from a flagged sale on the mandi watch page.',
  },
  hi: {
    h1: 'ज़िला अधिकारी को नोटिस का मसौदा',
    lead: 'हर आँकड़ा डैशबोर्ड से है। पत्र पढ़ें, बदलें, फिर सामान्य तरीक़े से भेजें: यहाँ से कुछ नहीं भेजा जाता।',
    by: (b: string) => (b === 'rules' ? 'शब्द: तय नमूना।' : `शब्द AI (${b}) ने सुधारे; आँकड़े नमूने से मिलाकर जाँचे गए।`),
    label: 'पत्र (आप बदल सकते हैं)', copy: 'कॉपी करें', copied: 'कॉपी हो गया', print: 'प्रिंट करें', loading: 'मसौदा बन रहा है…',
    back: '← मंडी निगरानी पर लौटें',
    noSale: 'नोटिस का मसौदा मंडी निगरानी पेज पर किसी चिह्नित बिक्री से खोलें।',
  },
}
