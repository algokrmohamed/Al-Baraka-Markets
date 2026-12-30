// بيانات كتالوج أسواق البركة الافتراضية (قابلة للتعديل بالكامل من لوحة الإدارة)

const DEFAULT_SETTINGS = {
  storeName: 'أسواق البركة',
  tagline: 'خضار وفاكهة طازجة يومياً',
  whatsapp: '201000000000', // استبدله برقم واتساب المحل الحقيقي بدون +
  displayPhone: '01000000000',
  address: 'توصيل سريع لجميع مناطق الحي يومياً من 8 ص حتى 12 منتصف الليل',
  freeShipThreshold: 250,
  instapayHandle: 'asowak.elbarka@instapay',
  walletNumber: '01000000000',
  walletNumbers: ['01000000000'],
  branches: [
    { id: 'br-1', name: 'الفرع الرئيسي', address: 'شارع السوق العمومي' },
    { id: 'br-2', name: 'فرع الحي الأول', address: 'بجوار مسجد الرحمة' },
    { id: 'br-3', name: 'فرع الحي الثاني', address: 'شارع المدارس' }
  ],
  socialLinks: {
    facebook: '',
    whatsappGroup: '',
    instagram: ''
  },
  adminPin: '1234',
  currency: 'ج.م',
  storeOpen: true,
  closedMessage: 'المحل مغلق حالياً لاستقبال الطلبات. نعود للعمل قريباً!',
  heroTitle: 'خضار وفاكهة أسواق البركة لحد باب بيتك',
  heroSubtitle: 'بننقي لك أحلى حباية بإيدينا ونوصلها لك خلال 30 دقيقة بأحسن سعر وجودة مضمونة.',
  firebaseUrl: 'https://asowak-elbarka-default-rtdb.firebaseio.com'
};

const DEFAULT_AREAS = [
  { id: 'area-1', name: 'وسط الحي / شارع السوق', fee: 15, eta: '20 د' },
  { id: 'area-2', name: 'الحي الأول / المجاورة الأولى', fee: 20, eta: '30 د' },
  { id: 'area-3', name: 'الحي الثاني / شارع المدارس', fee: 25, eta: '35 د' },
  { id: 'area-4', name: 'المناطق المجاورة (أبعد قليلاً)', fee: 35, eta: '45 د' }
];

const DEFAULT_COUPONS = [
  { code: 'BARAKA10', type: 'percent', value: 10, label: 'خصم 10% على إجمالي السلة' },
  { code: 'WELCOME20', type: 'fixed', value: 20, minSubtotal: 150, label: 'خصم 20 ج.م للطلبات فوق 150 ج.م' },
  { code: 'FREE', type: 'free_ship', value: 0, label: 'توصيل مجاني تماماً!' }
];

const CATEGORIES = [
  { id: 'all', name: 'الكل', emoji: '🧺', image: 'assets/hero-box.jpg' },
  { id: 'vegetables', name: 'قسم الخضروات', emoji: '🥦', image: 'assets/cat-vegetables.jpg' },
  { id: 'fruits', name: 'قسم الفاكهة', emoji: '🍎', image: 'assets/cat-fruits.jpg' },
  { id: 'herbs', name: 'الورقيات', emoji: '🌿', image: 'assets/cat-herbs.jpg' },
  { id: 'dates', name: 'البلح', emoji: '🌴', image: 'assets/cat-dates.jpg' },
  { id: 'honey', name: 'العسل', emoji: '🍯', image: 'assets/cat-honey.jpg' },
  { id: 'canned', name: 'المعلبات', emoji: '🥫', image: 'assets/cat-canned.jpg' }
];

const DEFAULT_PRODUCTS = [
  // خضار طازج
  {
    id: 'p-tomato',
    name: 'طماطم بلدي طازجة',
    category: 'vegetables',
    price: 16,
    oldPrice: 20,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 }
    ],
    image: 'assets/tomatoes.jpg',
    emoji: '🍅',
    desc: 'طماطم بلدي حمراء وجامدة منتقاة حبة بحبة يومياً، ممتازة للسلطة والطبخ.',
    tip: 'تُحفظ في مكان بارد وجيد التهوية لمدة أطول.',
    inStock: true,
    featured: true,
    badge: 'طازج اليوم'
  },
  {
    id: 'p-cucumber',
    name: 'خيار بلدي مقرمش',
    category: 'vegetables',
    price: 22,
    oldPrice: 0,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 }
    ],
    image: 'assets/cucumbers.jpg',
    emoji: '🥒',
    desc: 'خيار صغير بلدي طازج ومقرمش بدون مرارة، مثالي للسلطة والسندوتشات.',
    tip: 'ضعه في كيس ورقي داخل الثلاجة ليبقى مقرمشاً.',
    inStock: true,
    featured: false,
    badge: 'قطفة الصباح'
  },
  {
    id: 'p-potato',
    name: 'بطاطس تحمير ذهبية',
    category: 'vegetables',
    price: 18,
    oldPrice: 22,
    unit: 'كيلو',
    unitOptions: [
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 },
      { label: '5 كيلو (شكارة)', multiplier: 5 }
    ],
    image: 'assets/potatoes.jpg',
    emoji: '🥔',
    desc: 'بطاطس تحمير فرز أول مقرمشة من بره وطرية من جوه، نظيفة ومغسولة.',
    tip: 'تُحفظ في مكان مظلم وجاف بعيداً عن الثلاجة.',
    inStock: true,
    featured: true,
    badge: 'فرز أول'
  },
  {
    id: 'p-pepper',
    name: 'فلفل ألوان مشكل',
    category: 'vegetables',
    price: 45,
    oldPrice: 55,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 }
    ],
    image: 'assets/peppers.jpg',
    emoji: '🫑',
    desc: 'تشكيلة فلفل ألوان أحمر وأصفر وأخضر لحم سميك وطعم مسكر وطازج.',
    tip: 'مناسب للشوي والسلطة والأكل الصحي.',
    inStock: true,
    featured: true
  },
  {
    id: 'p-onion',
    name: 'بصل أحمر بلدي ناشف',
    category: 'vegetables',
    price: 14,
    oldPrice: 0,
    unit: 'كيلو',
    unitOptions: [
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 },
      { label: '5 كيلو', multiplier: 5 }
    ],
    image: 'assets/onions.jpg',
    emoji: '🧅',
    desc: 'بصل أحمر ناشف فرز ممتاز، متماسك ومثالي لجميع الأكلات والسلطة.',
    tip: 'يُحفظ في سلة مهواة بعيداً عن الرطوبة.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-garlic',
    name: 'ثوم بلدي أبيض',
    category: 'vegetables',
    price: 60,
    oldPrice: 70,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 }
    ],
    image: 'assets/garlic.jpg',
    emoji: '🧄',
    desc: 'ثوم بلدي قوي النكهة وممتاز للتخزين والاستخدام اليومي.',
    tip: 'احتفظ به في مكان جاف ومهوى.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-carrot',
    name: 'جزر سكري طازج',
    category: 'vegetables',
    price: 18,
    oldPrice: 0,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 }
    ],
    image: 'assets/carrots.jpg',
    emoji: '🥕',
    desc: 'جزر بلدي برتقالي غني وحلو الطعم، ممتاز للسلطة والعصائر والطبخ.',
    tip: 'مغسول ومصفى بعناية وجاهز للاستخدام.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-zucchini',
    name: 'كوسة بلدي فلاحية',
    category: 'vegetables',
    price: 26,
    oldPrice: 30,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 }
    ],
    image: 'assets/zucchini.jpg',
    emoji: '🥒',
    desc: 'كوسة صغيرة طرية وخضراء، ممتازة للمحشي أو الطبيخ الصحي.',
    tip: 'اختاريها دايماً بنفس الحجم لنتيجة تسوية مثالية.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-eggplant',
    name: 'باذنجان رومي أسود لامع',
    category: 'vegetables',
    price: 15,
    oldPrice: 0,
    unit: 'كيلو',
    unitOptions: [
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 }
    ],
    image: 'assets/eggplant.jpg',
    emoji: '🍆',
    desc: 'باذنجان رومي خفيف الوزن وقليل البذر، مثالي للشوي والمسقعة.',
    tip: 'طازج جداً من المزرعة يومياً.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-lemon',
    name: 'ليمون بلدي أصفر مليان عصير',
    category: 'vegetables',
    price: 38,
    oldPrice: 45,
    unit: 'كيلو',
    unitOptions: [
      { label: 'ربع كيلو', multiplier: 0.25 },
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 }
    ],
    image: 'assets/lemons.jpg',
    emoji: '🍋',
    desc: 'ليمون بلدي ناعم القشرة غني بالعصير والرائحة المنعشة.',
    tip: 'لا غنى عنه في كل مطبخ مصري.',
    inStock: true,
    featured: true
  },

  // فواكه طازجة
  {
    id: 'p-orange',
    name: 'برتقال عصير / صيفي مسكر',
    category: 'fruits',
    price: 20,
    oldPrice: 25,
    unit: 'كيلو',
    unitOptions: [
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 },
      { label: '3 كيلو', multiplier: 3 }
    ],
    image: 'assets/oranges.jpg',
    emoji: '🍊',
    desc: 'برتقال فالنسيا مصري طازج غني بالعصير وفيتامين سي وطعم مسكر طبيعي.',
    tip: 'ممتاز للأكل أو العصر اليومي.',
    inStock: true,
    featured: true,
    badge: 'الأكثر طلباً'
  },
  {
    id: 'p-banana',
    name: 'موز بلدي مستوي عسل',
    category: 'fruits',
    price: 28,
    oldPrice: 34,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 }
    ],
    image: 'assets/bananas.jpg',
    emoji: '🍌',
    desc: 'موز بلدي ذهبي طازج وحلو الطعم، مثالي للأطفال والسموذي.',
    tip: 'يمكنك طلب "أخضر شوية" من ملاحظات الطلب.',
    inStock: true,
    featured: true,
    badge: 'طازج اليوم'
  },
  {
    id: 'p-mango',
    name: 'مانجو سكري / عويس فاخر',
    category: 'fruits',
    price: 68,
    oldPrice: 80,
    unit: 'كيلو',
    unitOptions: [
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 },
      { label: '3 كيلو', multiplier: 3 }
    ],
    image: 'assets/mangoes.jpg',
    emoji: '🥭',
    desc: 'مانجو فاخرة مليانة لحم وبدون ألياف، رائحتها وطعمها لا يقاوم.',
    tip: 'نختارها بدرجة نضج مناسبة للأكل اليوم أو بعد يومين.',
    inStock: true,
    featured: true,
    badge: 'موسمي فاخر'
  },
  {
    id: 'p-strawberry',
    name: 'فراولة طازجة (علبة)',
    category: 'fruits',
    price: 35,
    oldPrice: 42,
    unit: 'علبة 500 جم',
    unitOptions: [
      { label: 'علبة (500 جم)', multiplier: 1 },
      { label: 'علبتين (1 كيلو)', multiplier: 2 }
    ],
    image: 'assets/strawberries.jpg',
    emoji: '🍓',
    desc: 'فراولة حمراء منتقاة بعناية وطعمها مسكر طبيعي، معبأة في علبة حافظة.',
    tip: 'تُغسل قبل الأكل مباشرة لتحافظ على نضارتها.',
    inStock: true,
    featured: true
  },
  {
    id: 'p-apple',
    name: 'تفاح أحمر وأخضر مقرمش',
    category: 'fruits',
    price: 75,
    oldPrice: 88,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 }
    ],
    image: 'assets/apples.jpg',
    emoji: '🍎',
    desc: 'تفاح فرز أول مقرمش وعصاري ومثالي لصحة العائلة واللانش بوكس.',
    tip: 'تُحفظ في درج الثلاجة لتبقى مقرمشة لأسابيع.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-grapes',
    name: 'عنب بناتي أحمر بدون بذر',
    category: 'fruits',
    price: 45,
    oldPrice: 52,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 }
    ],
    image: 'assets/grapes.jpg',
    emoji: '🍇',
    desc: 'عنب بناتي مسكر ومقرمش بدون بذر، عنقود كامل طازج.',
    tip: 'رائع بارد في أيام الصيف.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-watermelon',
    name: 'بطيخ أحمر مرمل (بالحبة)',
    category: 'fruits',
    price: 75,
    oldPrice: 90,
    unit: 'حبة متوسطة (5-6 ك)',
    unitOptions: [
      { label: 'حبة متوسطة', multiplier: 1 },
      { label: 'حبة كبيرة (7-8 ك)', multiplier: 1.35 }
    ],
    image: 'assets/watermelon.jpg',
    emoji: '🍉',
    desc: 'بطيخ مضمون أحمر ومسكر "على السكين"، منعش جداً للعيلة.',
    tip: 'مضمون الاستبدال لو طلعت مش حمراء.',
    inStock: true,
    featured: false,
    badge: 'مضمون'
  },
  {
    id: 'p-peach',
    name: 'خوخ بلدي مسكر طازج',
    category: 'fruits',
    price: 42,
    oldPrice: 50,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 }
    ],
    image: 'assets/peach.jpg',
    emoji: '🍑',
    desc: 'خوخ بلدي طري وعطري وطعمه مسكر، ممتاز للأكل والعصير الطبيعي.',
    tip: 'يُحفظ في الثلاجة بعد النضج الكامل.',
    inStock: true,
    featured: false
  },

  // ورقيات وأعشاب
  {
    id: 'p-herbs-pack',
    name: 'باقة خضرة محشي (شبت + بقدونس + كزبرة)',
    category: 'herbs',
    price: 10,
    oldPrice: 12,
    unit: '3 حزم طازجة',
    unitOptions: [
      { label: 'باقة (3 حزم)', multiplier: 1 },
      { label: 'باقتين (6 حزم)', multiplier: 2 }
    ],
    image: 'assets/herbs.jpg',
    emoji: '🌿',
    desc: 'خضرة فريش قطفة اليوم نظيفة وخضراء داكنة برائحة مميزة.',
    tip: 'لُفها في مناديل مطبخ داخل الثلاجة لبقاء النضارة.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-mint',
    name: 'نعناع بلدي طازج',
    category: 'herbs',
    price: 6,
    oldPrice: 0,
    unit: 'حزمة',
    unitOptions: [
      { label: 'حزمة', multiplier: 1 },
      { label: '3 حزم', multiplier: 2.5 }
    ],
    image: 'assets/mint.jpg',
    emoji: '🍃',
    desc: 'نعناع بلدي عطر جداً للشاي والليمون بالنعناع والسلطة.',
    tip: 'ضع أطرافه في كوب ماء بارد.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-lettuce',
    name: 'خس كابوتشا / بلدي مقرمش',
    category: 'herbs',
    price: 14,
    oldPrice: 0,
    unit: 'حبة',
    unitOptions: [
      { label: 'حبة واحدة', multiplier: 1 },
      { label: 'حبتين', multiplier: 2 }
    ],
    image: 'assets/lettuce.jpg',
    emoji: '🥬',
    desc: 'خس طازج ومقرمش مثالي لجميع أنواع السلطات والبرجر.',
    tip: 'مليان ماء ومنعش جداً.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-arugula',
    name: 'جرجير بلدي طازج',
    category: 'herbs',
    price: 5,
    oldPrice: 0,
    unit: 'حزمة',
    unitOptions: [
      { label: 'حزمة', multiplier: 1 },
      { label: '3 حزم', multiplier: 2.6 }
    ],
    image: 'assets/arugula.jpg',
    emoji: '🌱',
    desc: 'جرجير بلدي أخضر وطازج، أساسي على السفرة المصرية.',
    tip: 'قطفة اليوم من أرض زراعية نظيفة.',
    inStock: true,
    featured: false
  },

  // البلح
  {
    id: 'p-dates-siwi',
    name: 'تمر سيوي فاخر (علبة)',
    category: 'dates',
    price: 85,
    oldPrice: 100,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 }
    ],
    image: 'assets/dates.jpg',
    emoji: '🌴',
    desc: 'تمر سيوي طبيعي طري وحلو بدون إضافات أو سكر، ممتاز للطاقة والفطار.',
    tip: 'يُحفظ في علبة محكمة الغلق.',
    inStock: true,
    featured: true,
    badge: 'فاخر'
  },
  {
    id: 'p-dates-zaghloul',
    name: 'بلح رطب / زغلول طازج',
    category: 'dates',
    price: 45,
    oldPrice: 55,
    unit: 'كيلو',
    unitOptions: [
      { label: 'نصف كيلو', multiplier: 0.5 },
      { label: '1 كيلو', multiplier: 1 },
      { label: '2 كيلو', multiplier: 2 }
    ],
    image: 'assets/dates.jpg',
    emoji: '🌴',
    desc: 'بلح طازج مسكر ومختار بعناية يومياً، مثالي للأكل والعيلة.',
    tip: 'يُحفظ في الثلاجة ليبقى طازجاً ومقرمشاً.',
    inStock: true,
    featured: false
  },

  // العسل
  {
    id: 'p-honey-bee',
    name: 'عسل نحل طبيعي صافي',
    category: 'honey',
    price: 190,
    oldPrice: 220,
    unit: 'برطمان 500 جم',
    unitOptions: [
      { label: 'برطمان 500 جم', multiplier: 1 },
      { label: 'برطمان 1 كيلو', multiplier: 1.9 }
    ],
    image: 'assets/honey.jpg',
    emoji: '🍯',
    desc: 'عسل نحل طبيعي 100% نقي بدون أي إضافات، غني بالفوائد والطاقة.',
    tip: 'يُحفظ في درجة حرارة الغرفة بعيداً عن الشمس المباشرة.',
    inStock: true,
    featured: true,
    badge: 'طبيعي 100%'
  },
  {
    id: 'p-honey-black',
    name: 'عسل أسود قصب طبيعي',
    category: 'honey',
    price: 55,
    oldPrice: 65,
    unit: 'برطمان 700 جم',
    unitOptions: [
      { label: 'برطمان 700 جم', multiplier: 1 },
      { label: 'عبوتين', multiplier: 1.95 }
    ],
    image: 'assets/black-honey.jpg',
    emoji: '🍯',
    desc: 'عسل أسود صعيدي أصلي من قصب السكر الطبيعي، ثقيل وغني بالحديد.',
    tip: 'ممتاز مع الطحينة والفطير المشلتت أو لتحلية المشروبات.',
    inStock: true,
    featured: true,
    badge: 'أصلي'
  },

  // المعلبات
  {
    id: 'p-canned-sauce',
    name: 'صلصة طماطم طبيعية (برطمان)',
    category: 'canned',
    price: 32,
    oldPrice: 38,
    unit: 'برطمان 380 جم',
    unitOptions: [
      { label: 'برطمان واحد', multiplier: 1 },
      { label: '3 برطمانات', multiplier: 2.85 }
    ],
    image: 'assets/cat-canned.jpg',
    emoji: '🥫',
    desc: 'صلصة طماطم مركزة طبيعية بدون مواد حافظة، ممتازة للطبخ السريع.',
    tip: 'تُحفظ في الثلاجة بعد الفتح.',
    inStock: true,
    featured: false
  },
  {
    id: 'p-canned-tuna',
    name: 'تونة قطع فاخرة (علبة)',
    category: 'canned',
    price: 58,
    oldPrice: 68,
    unit: 'علبة 185 جم',
    unitOptions: [
      { label: 'علبة واحدة', multiplier: 1 },
      { label: '3 علب', multiplier: 2.9 }
    ],
    image: 'assets/cat-canned.jpg',
    emoji: '🥫',
    desc: 'تونة قطعة واحدة خفيفة وصحية جاهزة للأكل والسلطة.',
    tip: 'مناسبة للدايت والوجبات السريعة.',
    inStock: true,
    featured: false
  }
];
