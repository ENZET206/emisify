
const TOPICS = [
  {
    keys: ['transportasi', 'kendaraan', 'motor', 'mobil', 'bus', 'kereta', 'krl', 'pesawat', 'ojek', 'sepeda', 'transport', 'vehicle'],
    id: 'Transportasi menghasilkan emisi karbon terutama dari pembakaran bahan bakar. Motor dan mobil berbahan bakar bensin atau solar menghasilkan CO₂ ketika digunakan. Semakin jauh perjalanan dan semakin besar konsumsi bahan bakar, biasanya semakin tinggi emisinya.',
    en: 'Transportation produces carbon emissions mainly through fuel combustion. Motorcycles and cars using gasoline or diesel release CO₂ when used. Longer journeys and higher fuel consumption generally result in higher emissions.'
  },
  {
    keys: ['listrik', 'elektrik', 'electricity', 'kwh', 'tagihan listrik', 'pemakaian listrik'],
    id: 'Penggunaan listrik dapat menghasilkan emisi karbon karena sebagian listrik masih diproduksi menggunakan batu bara dan bahan bakar fosil. Semakin banyak listrik yang digunakan, semakin besar potensi emisinya. Menghemat listrik dapat membantu mengurangi dampak tersebut.',
    en: 'Electricity use can produce carbon emissions because some electricity is still generated using coal and fossil fuels. The more electricity you use, the higher the potential emissions. Saving electricity can help reduce this impact.'
  },
  {
    keys: ['ac', 'air conditioner', 'pendingin ruangan', 'air conditioning'],
    id: 'AC menggunakan energi listrik untuk mendinginkan ruangan. Semakin lama AC menyala dan semakin rendah suhu yang diatur, biasanya semakin besar konsumsi listriknya. Kamu bisa mengurangi penggunaan energi dengan mengatur suhu sekitar 24–26°C dan mematikan AC saat tidak digunakan.',
    en: 'Air conditioners use electricity to cool rooms. Longer usage and lower temperature settings generally increase electricity consumption. You can save energy by setting the temperature around 24–26°C and turning the AC off when it is not needed.'
  },
  {
    keys: ['elektronik', 'komputer', 'laptop', 'televisi', 'tv', 'charger', 'ponsel', 'hp', 'gadget'],
    id: 'Peralatan elektronik menggunakan listrik ketika dinyalakan atau sedang mengisi daya. Walaupun konsumsi satu perangkat terlihat kecil, penggunaan banyak perangkat setiap hari dapat menambah emisi dari konsumsi listrik.',
    en: 'Electronic devices use electricity when operating or charging. Although one device may consume little energy, using many devices every day can increase emissions from electricity consumption.'
  },
  {
    keys: ['makanan', 'daging', 'sapi', 'ayam', 'sayuran', 'food', 'meat'],
    id: 'Produksi makanan juga dapat menghasilkan emisi karbon. Emisi berasal dari peternakan, pertanian, penggunaan pupuk, pengolahan, pengemasan, dan distribusi makanan. Mengurangi makanan yang terbuang dan memilih makanan secara bijak dapat membantu mengurangi dampaknya.',
    en: 'Food production can also generate carbon emissions. These emissions come from livestock, farming, fertilizers, processing, packaging, and food distribution. Reducing food waste and making thoughtful food choices can help lower the impact.'
  },
  {
    keys: ['sampah', 'limbah', 'plastik', 'daur ulang', 'recycle', 'waste'],
    id: 'Sampah dapat menghasilkan emisi karbon, terutama ketika sampah organik membusuk di tempat pembuangan akhir. Sampah juga menghasilkan emisi selama proses produksi, pengangkutan, dan pengolahan. Memilah sampah, menggunakan kembali barang, dan mengurangi plastik sekali pakai dapat membantu.',
    en: 'Waste can produce carbon emissions, especially when organic waste decomposes in landfills. Emissions are also generated during production, transportation, and waste processing. Sorting waste, reusing items, and reducing single-use plastic can help.'
  },
  {
    keys: ['air bersih', 'air', 'mandi', 'keran', 'water'],
    id: 'Penggunaan air berhubungan dengan emisi karbon karena air perlu dipompa, diolah, dan didistribusikan. Penggunaan air panas juga membutuhkan energi. Menghemat air dapat membantu mengurangi kebutuhan energi dalam proses tersebut.',
    en: 'Water use is connected to carbon emissions because water must be pumped, treated, and distributed. Heating water also requires energy. Saving water can reduce the energy needed for these processes.'
  },
  {
    keys: ['pohon', 'menanam pohon', 'hutan', 'tanaman', 'trees', 'forest'],
    id: 'Pohon membantu menyerap karbon dioksida dari atmosfer melalui proses fotosintesis. Menanam dan menjaga pohon merupakan salah satu cara mendukung lingkungan. Namun, penanaman pohon tetap perlu diimbangi dengan pengurangan emisi dari aktivitas manusia.',
    en: 'Trees help absorb carbon dioxide from the atmosphere through photosynthesis. Planting and protecting trees can support the environment. However, tree planting should be accompanied by reducing emissions from human activities.'
  },
  {
    keys: ['mengurangi emisi', 'kurangi emisi', 'mengurangi karbon', 'cara mengurangi', 'reduce emissions', 'hemat energi'],
    id: 'Ada beberapa cara sederhana untuk mengurangi emisi karbon: menggunakan transportasi umum, berjalan kaki untuk jarak dekat, menghemat listrik, mengurangi sampah makanan, menggunakan barang lebih lama, dan menghindari pemborosan energi.',
    en: 'There are several simple ways to reduce carbon emissions: use public transportation, walk for short trips, save electricity, reduce food waste, use items for longer, and avoid wasting energy.'
  },
  {
    keys: ['pemanasan global', 'global warming'],
    id: 'Pemanasan global adalah peningkatan suhu rata-rata bumi dalam jangka panjang. Salah satu penyebab utamanya adalah meningkatnya gas rumah kaca, termasuk karbon dioksida, akibat aktivitas manusia seperti pembakaran bahan bakar fosil dan perubahan penggunaan lahan.',
    en: 'Global warming is the long-term increase in Earth’s average temperature. One of its main causes is the increase in greenhouse gases, including carbon dioxide, from human activities such as burning fossil fuels and land-use changes.'
  },
  {
    keys: ['perubahan iklim', 'climate change', 'cuaca ekstrem'],
    id: 'Perubahan iklim adalah perubahan pola iklim dalam jangka panjang. Peningkatan gas rumah kaca akibat aktivitas manusia menjadi salah satu penyebab utamanya. Dampaknya dapat berupa perubahan pola hujan, kenaikan suhu, dan meningkatnya risiko cuaca ekstrem.',
    en: 'Climate change refers to long-term changes in climate patterns. Increased greenhouse gases from human activities are one of its main causes. Its impacts can include changing rainfall patterns, rising temperatures, and greater risks of extreme weather.'
  }
];

const KNOWLEDGE = {
  carbon_emission: {
    definition: {
      id: 'Emisi karbon adalah pelepasan karbon dioksida (CO₂) dan gas lain yang mengandung karbon ke atmosfer. Emisi ini dapat berasal dari aktivitas manusia seperti menggunakan kendaraan bermotor, memakai listrik yang dihasilkan dari bahan bakar fosil, kegiatan industri, dan pembakaran sampah. Emisi tersebut dapat meningkatkan jumlah gas rumah kaca di atmosfer.',
      en: 'Carbon emissions are the release of carbon dioxide (CO₂) and other carbon-containing gases into the atmosphere. They can come from human activities such as driving vehicles, using electricity generated from fossil fuels, industrial activities, and burning waste. These emissions can increase the amount of greenhouse gases in the atmosphere.'
    },
    causes: {
      id: 'Emisi karbon dapat berasal dari berbagai aktivitas, seperti pembakaran bensin dan solar pada kendaraan, penggunaan listrik dari batu bara, kegiatan industri, pembakaran hutan, serta produksi dan distribusi barang.',
      en: 'Carbon emissions can come from various activities, including burning gasoline and diesel in vehicles, using coal-generated electricity, industrial activities, forest burning, and the production and distribution of goods.'
    },
    impact: {
      id: 'Emisi karbon yang berlebihan dapat meningkatkan konsentrasi gas rumah kaca di atmosfer. Hal ini memperkuat efek rumah kaca dan berkontribusi terhadap pemanasan global serta perubahan iklim.',
      en: 'Excessive carbon emissions can increase the concentration of greenhouse gases in the atmosphere. This strengthens the greenhouse effect and contributes to global warming and climate change.'
    },
    reduction: {
      id: 'Kita dapat mengurangi emisi karbon dengan menggunakan transportasi umum, menghemat listrik, mengurangi penggunaan bahan bakar, mengurangi sampah, dan memilih produk yang lebih ramah lingkungan.',
      en: 'We can reduce carbon emissions by using public transportation, saving electricity, reducing fuel consumption, minimizing waste, and choosing more environmentally friendly products.'
    }
  },

  carbon_footprint: {
    definition: {
      id: 'Jejak karbon atau carbon footprint adalah jumlah total emisi gas rumah kaca yang dihasilkan oleh seseorang, kegiatan, produk, atau organisasi. Contohnya adalah emisi dari perjalanan menggunakan motor, pemakaian listrik di rumah, dan konsumsi makanan.',
      en: 'A carbon footprint is the total amount of greenhouse gas emissions produced by a person, activity, product, or organization. Examples include emissions from motorcycle trips, household electricity use, and food consumption.'
    }
  },

  co2e: {
    definition: {
      id: 'CO₂e atau carbon dioxide equivalent adalah satuan yang digunakan untuk menyamakan dampak berbagai gas rumah kaca ke dalam satu ukuran yang setara dengan karbon dioksida. Dengan CO₂e, emisi dari berbagai aktivitas dapat dihitung dan dibandingkan menggunakan satu satuan.',
      en: 'CO₂e, or carbon dioxide equivalent, is a unit used to express the impact of different greenhouse gases as an equivalent amount of carbon dioxide. It allows emissions from different activities to be measured and compared using one unit.'
    }
  },

  greenhouse: {
    definition: {
      id: 'Efek rumah kaca adalah proses ketika gas-gas di atmosfer menahan sebagian panas yang dipancarkan permukaan bumi. Proses alami ini membuat bumi tetap hangat. Namun, peningkatan gas rumah kaca akibat aktivitas manusia dapat membuat suhu bumi meningkat secara berlebihan.',
      en: 'The greenhouse effect is the process in which gases in the atmosphere trap some of the heat released by Earth’s surface. This natural process keeps Earth warm. However, increased greenhouse gases from human activities can cause excessive warming.'
    }
  },

  emission_factor: {
    definition: {
      id: 'Faktor emisi adalah angka yang digunakan untuk memperkirakan jumlah emisi dari suatu aktivitas. Contohnya, penggunaan listrik dihitung berdasarkan jumlah energi yang digunakan dan faktor emisi listrik. Rumus sederhananya adalah jumlah aktivitas dikalikan faktor emisi.',
      en: 'An emission factor is a value used to estimate the emissions produced by an activity. For example, electricity emissions can be estimated using the amount of electricity consumed multiplied by the electricity emission factor.'
    }
  },

  calculation: {
    definition: {
      id: 'Perhitungan emisi sederhana menggunakan rumus: Emisi = Data Aktivitas × Faktor Emisi. Contohnya, untuk menghitung emisi listrik, jumlah pemakaian listrik dalam kWh dikalikan dengan faktor emisi listrik yang sesuai. Hasilnya biasanya dinyatakan dalam kg CO₂e.',
      en: 'A simple emissions calculation uses this formula: Emissions = Activity Data × Emission Factor. For electricity, the amount consumed in kWh is multiplied by the relevant electricity emission factor. The result is usually expressed in kg CO₂e.'
    }
  }
};

const INTENTS = {
  greeting: {
    id: [
      'Halo! 👋 Selamat datang di Emisify. Ada yang ingin kamu tanyakan tentang emisi karbon atau lingkungan?',
      'Hai! Senang bertemu denganmu. Yuk, ngobrol tentang emisi karbon bersama Emisify!',
      'Halo! Aku Emisify, asisten konsultasi emisi karbon. Silakan tanyakan apa saja seputar lingkungan.'
    ],
    en: [
      'Hello! 👋 Welcome to Emisify. What would you like to know about carbon emissions or the environment?',
      'Hi! Nice to meet you. Let’s talk about carbon emissions with Emisify!',
      'Hello! I am Emisify, your carbon emissions consultation assistant. Feel free to ask me anything about the environment.'
    ]
  },
  thanks: {
    id: [
      'Sama-sama! Senang bisa membantu. Jangan ragu bertanya lagi jika kamu ingin mengetahui lebih banyak tentang emisi karbon. 😊',
      'Dengan senang hati! Semoga informasi tadi bermanfaat untukmu.'
    ],
    en: [
      'You’re welcome! Feel free to ask again if you want to learn more about carbon emissions. 😊',
      'My pleasure! I hope the information was helpful.'
    ]
  },
  identity: {
    id: [
      'Aku Emisify, asisten konsultasi emisi karbon. Aku membantu menjelaskan emisi dari aktivitas sehari-hari dan memberikan saran sederhana untuk menguranginya.',
      'Emisify adalah asisten yang membantu kamu memahami jejak karbon, sumber emisi, dan cara menjalani aktivitas yang lebih ramah lingkungan.'
    ],
    en: [
      'I am Emisify, a carbon emissions consultation assistant. I help explain emissions from everyday activities and provide simple suggestions to reduce them.',
      'Emisify helps you understand your carbon footprint, emission sources, and ways to make everyday activities more environmentally friendly.'
    ]
  }
};

const FALLBACK = {
  id: 'Menarik! Aku bisa membantu menjelaskan berbagai hal tentang emisi karbon, transportasi, listrik, penggunaan AC, makanan, sampah, dan cara mengurangi jejak karbon. Bisa ceritakan sedikit lebih spesifik apa yang ingin kamu ketahui?',
  en: 'Interesting! I can help explain carbon emissions, transportation, electricity, air conditioning, food, waste, and ways to reduce your carbon footprint. Could you tell me a little more specifically what you would like to know?'
};

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasPhrase(text, phrases) {
  return phrases.some(phrase => {
    const normalizedPhrase = normalize(phrase);
    return (` ${text} `).includes(` ${normalizedPhrase} `);
  });
}

function hashText(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function chooseAnswer(responses, text) {
  if (Array.isArray(responses)) {
    return responses[hashText(text) % responses.length];
  }
  return responses;
}

function detectLanguage(lang) {
  return String(lang || 'id').toLowerCase().startsWith('en') ? 'en' : 'id';
}

function detectGreeting(text) {
  return hasPhrase(text, [
    'halo', 'hai', 'hello', 'hi', 'hey',
    'selamat pagi', 'selamat siang',
    'selamat sore', 'selamat malam'
  ]);
}

function detectThanks(text) {
  return hasPhrase(text, [
    'terima kasih', 'makasih', 'thanks',
    'thank you', 'thankyou', 'thx'
  ]);
}

function detectIdentity(text) {
  return hasPhrase(text, [
    'siapa kamu', 'kamu siapa', 'apa itu emisify',
    'apa itu emsify', 'tentang emisify',
    'what is emisify', 'who are you'
  ]);
}

function detectQuestionIntent(text) {
  if (hasPhrase(text, [
    'apa itu', 'apa pengertian', 'pengertian',
    'definisi', 'itu apa', 'apa yang dimaksud',
    'what is', 'definition of', 'define'
  ])) return 'definition';

  if (hasPhrase(text, [
    'penyebab', 'mengapa bisa', 'kenapa bisa',
    'apa yang menyebabkan', 'faktor penyebab',
    'why does', 'causes of', 'cause of'
  ])) return 'causes';

  if (hasPhrase(text, [
    'dampak', 'akibat', 'pengaruh',
    'apa akibat', 'apa dampaknya',
    'impact of', 'effects of'
  ])) return 'impact';

  if (hasPhrase(text, [
    'cara mengurangi', 'bagaimana mengurangi',
    'bagaimana cara', 'solusi', 'mengatasinya',
    'how to reduce', 'how can i reduce'
  ])) return 'reduction';

  if (hasPhrase(text, [
    'hitung', 'perhitungan', 'rumus',
    'cara menghitung', 'menghitung emisi',
    'calculate', 'calculation', 'formula'
  ])) return 'calculation';

  return 'general';
}

function detectSpecificTopic(text) {
  if (hasPhrase(text, [
    'jejak karbon', 'carbon footprint',
    'jejak emisi', 'carbon foot print'
  ])) return 'carbon_footprint';

  if (hasPhrase(text, [
    'co2e', 'co2 equivalent', 'carbon dioxide equivalent'
  ])) return 'co2e';

  if (hasPhrase(text, [
    'efek rumah kaca', 'gas rumah kaca',
    'greenhouse effect', 'greenhouse gas'
  ])) return 'greenhouse';

  if (hasPhrase(text, [
    'faktor emisi', 'emission factor'
  ])) return 'emission_factor';

  if (hasPhrase(text, [
    'emisi karbon', 'emisi co2', 'carbon emission',
    'carbon emissions', 'karbon dioksida', 'co2',
    'emisi gas karbon'
  ])) return 'carbon_emission';

  if (hasPhrase(text, [
    'pemanasan global', 'global warming'
  ])) return 'carbon_emission';

  return null;
}

function findBestTopic(text) {
  let bestTopic = null;
  let bestScore = 0;

  for (const topic of TOPICS) {
    let score = 0;

    for (const key of topic.keys) {
      const normalizedKey = normalize(key);

      if (!normalizedKey) continue;

      if (text.includes(normalizedKey)) {
        score += normalizedKey.includes(' ') ? 3 : 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  return bestTopic;
}

function asksForPersonalData(text) {
  return hasPhrase(text, [
    'data saya', 'hasil saya', 'emisi saya',
    'jejak karbon saya', 'total emisi saya',
    'berapa emisi saya', 'berapa total emisi',
    'hasil perhitungan saya', 'my emissions',
    'my results', 'my carbon footprint'
  ]);
}

function getContextAnswer(contextSummary, lang) {
  if (!contextSummary) return '';

  if (typeof contextSummary === 'string') {
    return contextSummary.trim();
  }

  if (typeof contextSummary === 'object') {
    return contextSummary[lang] ||
      contextSummary.summary ||
      contextSummary.text ||
      '';
  }

  return '';
}

function demoAnswer({
  message,
  lang = 'id',
  contextSummary = null,
  recommendation = null
} = {}) {
  const language = detectLanguage(lang);
  const text = normalize(message);

  if (!text) {
    return FALLBACK[language];
  }

  // 1. Sapaan: jangan tampilkan data pribadi.
  if (detectGreeting(text) && text.split(' ').length <= 8) {
    return chooseAnswer(INTENTS.greeting[language], text);
  }

  // 2. Ucapan terima kasih.
  if (detectThanks(text)) {
    return chooseAnswer(INTENTS.thanks[language], text);
  }

  // 3. Pertanyaan tentang identitas Emisify.
  if (detectIdentity(text)) {
    return chooseAnswer(INTENTS.identity[language], text);
  }

  // 4. Data pribadi hanya ditampilkan jika memang diminta.
  if (asksForPersonalData(text)) {
    const personalData = getContextAnswer(contextSummary, language);

    if (personalData) {
      return personalData;
    }

    return language === 'id'
      ? 'Aku belum menerima data perhitungan emisi pribadimu. Silakan isi aktivitas sehari-hari terlebih dahulu agar Emisify bisa membantu memperkirakan emisi yang dihasilkan.'
      : 'I have not received your personal emissions calculation yet. Please enter your daily activities first so Emisify can help estimate your emissions.';
  }

  // 5. Deteksi topik khusus terlebih dahulu.
  const specificTopic = detectSpecificTopic(text);
  const intent = detectQuestionIntent(text);

  if (specificTopic && KNOWLEDGE[specificTopic]) {
    const knowledge = KNOWLEDGE[specificTopic];
    const answer = knowledge[intent] || knowledge.definition;

    if (answer) return answer[language];
  }

  // 6. Topik umum berdasarkan kata kunci.
  const topic = findBestTopic(text);

  if (topic) {
    return topic[language] || topic.id;
  }

  // 7. Rekomendasi hanya jika memang tersedia.
  if (recommendation && asksForPersonalData(text)) {
    return typeof recommendation === 'string'
      ? recommendation
      : recommendation[language] || recommendation.text || '';
  }

  // 8. Jawaban cadangan.
  return FALLBACK[language];
}

async function* streamDemo(args = {}) {
  const answer = demoAnswer(args);

  // Pecah jawaban menjadi potongan kecil agar tampil seperti streaming.
  const words = answer.split(/(\s+)/);
  let buffer = '';

  for (const word of words) {
    buffer += word;

    if (buffer.length >= 18) {
      yield buffer;
      buffer = '';
      await new Promise(resolve => setTimeout(resolve, 25));
    }
  }

  if (buffer) {
    yield buffer;
  }
}

module.exports = {
  name: 'demo',
  isConfigured: () => true,
  answer: demoAnswer,
  stream: streamDemo
};
