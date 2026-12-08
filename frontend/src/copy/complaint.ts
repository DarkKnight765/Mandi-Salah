export const copy = {
  en: {
    h1: 'Report a problem', lead: 'Payment not received, weighed short, purchase centre closed, an extra fee taken? Say what happened and we tell you who handles it.',
    label: 'What happened?', send: 'Find who handles it', sending: 'Looking…', speak: 'Speak', listening: 'Listening…',
    examples: ['सीतापुर क्रय केंद्र पर 10 दिन से धान का पैसा नहीं आया', 'barabanki mandi me vyapari ne kam tola', 'kray kendra band mila, hardoi', 'आढ़ती ने कमीशन के नाम पर ज़्यादा पैसा काटा'],
    order: 'Contact them in this order', keep: 'Keep ready', call: 'Call', open: 'Open', source: 'Source',
    assumed: 'our assumption: no complaint line of its own was found',
    by: (b: string) => (b === 'rules' ? 'Problem picked by keyword rules.' : b === 'slip' ? 'Problem picked by code from your sale slip’s checks; the offices and numbers come from our checked list.' : `Problem picked by AI (${b}); the offices and numbers come from our checked list.`),
    fromSlip: 'From your sale slip:',
    counted: 'We don’t forward complaints. Only a count (the kind of problem, the district and the day) reaches officials, never your words.',
    notCounted: 'We don’t forward complaints, and nothing about this one was kept.', back: '← Ask about selling',
  },
  hi: {
    h1: 'शिकायत बताएँ', lead: 'भुगतान नहीं मिला, कम तौला, क्रय केंद्र बंद, ज़्यादा पैसा काटा? बताइए क्या हुआ, हम बताएँगे कौन सुनता है।',
    label: 'क्या हुआ?', send: 'कौन सुनेगा, बताइए', sending: 'देख रहे हैं…', speak: 'बोलें', listening: 'सुन रहे हैं…',
    examples: ['सीतापुर क्रय केंद्र पर 10 दिन से धान का पैसा नहीं आया', 'बाराबंकी मंडी में व्यापारी ने कम तौला', 'हरदोई में क्रय केंद्र बंद मिला', 'आढ़ती ने कमीशन के नाम पर ज़्यादा पैसा काटा'],
    order: 'इसी क्रम में संपर्क करें', keep: 'साथ रखें', call: 'फ़ोन करें', open: 'खोलें', source: 'स्रोत',
    assumed: 'हमारा अनुमान: इसकी अपनी शिकायत लाइन नहीं मिली',
    by: (b: string) => (b === 'rules' ? 'समस्या तय शब्दों से पहचानी गई।' : b === 'slip' ? 'समस्या आपकी बिक्री पर्ची की जाँच से कोड ने चुनी; दफ़्तर और नंबर हमारी जाँची सूची से हैं।' : `समस्या AI (${b}) ने पहचानी; दफ़्तर और नंबर हमारी जाँची सूची से हैं।`),
    fromSlip: 'आपकी बिक्री पर्ची से:',
    counted: 'हम शिकायत आगे नहीं भेजते। अधिकारियों तक सिर्फ़ गिनती (समस्या का प्रकार, ज़िला और दिन) पहुँचती है, आपके शब्द कभी नहीं।',
    notCounted: 'हम शिकायत आगे नहीं भेजते, और इस शिकायत का कुछ भी नहीं रखा गया।', back: '← बिक्री के बारे में पूछें',
  },
}
