export const copy = {
  en: {
    h1: 'Ask about a government scheme', lead: 'MSP buying, payment, registration, help for potato, pulses and oilseeds. The answer is the government’s own words, quoted with its source.',
    label: 'Your question', ask: 'Ask', asking: 'Looking…', speak: 'Speak', listening: 'Listening…',
    examples: ['dhan ka paisa kab milega?', 'आलू 700 से कम बिका तो कोई मदद मिलेगी?', 'arhar ki sarkari kharid hoti hai kya?', 'gehun bechne ke liye registration kahan karein?'],
    official: 'Government release', news: 'News report of an announcement', read: 'Read the source',
    by: (b: string) => (b === 'rules' ? 'Passage picked by keyword rules.' : `Passage picked by AI (${b}); the words are the source’s own.`),
    none: (h: string) => `We have no official passage that answers this. Call the toll-free helpline ${h}.`,
    unsure: (h: string) => `Not sure it fits your case? Toll-free helpline ${h}.`, all: 'Every source we answer from', back: '← Ask about selling',
  },
  hi: {
    h1: 'सरकारी योजना के बारे में पूछें', lead: 'MSP ख़रीद, भुगतान, पंजीकरण, आलू, दलहन और तिलहन के लिए मदद। जवाब सरकार के अपने शब्द हैं, स्रोत के साथ।',
    label: 'आपका सवाल', ask: 'पूछें', asking: 'देख रहे हैं…', speak: 'बोलें', listening: 'सुन रहे हैं…',
    examples: ['धान का पैसा कब मिलेगा?', 'आलू 700 से कम बिका तो कोई मदद मिलेगी?', 'अरहर की सरकारी ख़रीद होती है क्या?', 'गेहूं बेचने के लिए पंजीकरण कहाँ करें?'],
    official: 'सरकारी विज्ञप्ति', news: 'घोषणा की समाचार रिपोर्ट', read: 'स्रोत पढ़ें',
    by: (b: string) => (b === 'rules' ? 'अंश तय शब्दों से चुना गया।' : `अंश AI (${b}) ने चुना; शब्द स्रोत के अपने हैं।`),
    none: (h: string) => `इसका जवाब देने वाला कोई सरकारी अंश हमारे पास नहीं है। टोल-फ़्री हेल्पलाइन ${h} पर फ़ोन करें।`,
    unsure: (h: string) => `पक्का नहीं कि यह आपके मामले पर लागू है? टोल-फ़्री हेल्पलाइन ${h}।`, all: 'जिन स्रोतों से हम जवाब देते हैं', back: '← बिक्री के बारे में पूछें',
  },
}
