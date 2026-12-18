'use strict';

/* ============================================================
   FORMATS — chaque format = une scène de photo prête à vendre.
   Les prompts sont en anglais (les modèles image y répondent mieux).
   ============================================================ */
const FORMATS = [
  // ---------------------------- UGC ----------------------------
  {
    id: 'ugc-selfie-bed',
    group: 'ugc',
    name: 'Selfie chambre',
    icon: '🛏️',
    desc: 'Téléphone à la main, chambre cosy, lumière naturelle. Le classique UGC.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A casual handheld smartphone front-camera selfie in a cosy bedroom with natural window light. The person is close to the camera, relaxed and authentic, holding the product up so it is clearly visible near their face or chest. Real-life slightly imperfect UGC energy: natural skin texture, soft grain, gentle window shadows, lived-in background, no studio lighting and no retouching.',
    variations: [
      'sitting on the edge of an unmade bed, white sheets behind',
      'cross-legged on the bed with a cosy blanket, morning light',
      'standing by the window with plants, soft daylight',
      'leaning on the headboard, warm bedside lamp',
      'fresh morning look, hair loosely tied up',
      'cosy evening, oversized hoodie, dim warm light'
    ]
  },
  {
    id: 'ugc-mirror',
    group: 'ugc',
    name: 'Miroir',
    icon: '🪞',
    desc: 'Selfie dans le miroir, téléphone devant le visage, produit bien visible.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'An authentic UGC mirror selfie in a bathroom or bedroom: the person holds the phone in front of the mirror so the phone partly covers their face, and holds the product clearly visible in the other hand or on the counter in frame. Natural light, casual outfit, real home details, slight grain, photographed on a phone, not a professional shoot.',
    variations: [
      'bathroom mirror with warm bulbs',
      'full-body bedroom mirror, casual outfit',
      'cluttered vanity with simple everyday toiletries',
      'morning routine, robe or loungewear',
      'evening routine, hair down',
      'small hallway mirror, soft daylight'
    ]
  },
  {
    id: 'ugc-pov-product',
    group: 'ugc',
    name: 'POV produit',
    icon: '🤳',
    desc: 'Vue à la première personne : la main tient le produit, le décor est flou.',
    ratio: '9:16',
    usesModel: false,
    refs: ['product'],
    prompt: 'A first-person POV smartphone photo: one hand holds the product in the foreground, centred and in sharp focus, while a cosy real home background is softly blurred. No face visible. Casual natural daylight, authentic UGC snapshot, the product label fully visible and readable.',
    variations: [
      'hand with a natural manicure, kitchen counter background',
      'hand in a soft sleeve, living room sofa background',
      'on a wooden desk with a laptop blurred behind',
      'in a parked car, passenger seat background',
      'on a café table, blurred terrace background',
      'on a bathroom shelf, soft morning light'
    ]
  },
  {
    id: 'ugc-unboxing',
    group: 'ugc',
    name: 'Unboxing',
    icon: '📦',
    desc: 'Ouverture du colis à la maison, produit déballé, joie sincère.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A candid UGC-style photo of the person opening a delivery package at home and discovering the product. Genuine happy or surprised expression, the product clearly visible in their hands or right in front of them, cardboard box and tissue paper in frame. Handheld smartphone photo, real living space, natural light, authentic and unpolished.',
    variations: [
      'sitting on the living room floor with an open box',
      'on the sofa, package on the coffee table',
      'at the kitchen table, box half open',
      'laughing to camera while holding the product up',
      'looking down at the product in both hands',
      'over-the-shoulder phone shot of the unboxing'
    ]
  },
  {
    id: 'ugc-routine',
    group: 'ugc',
    name: 'Routine',
    icon: '🚿',
    desc: 'Moment de routine quotidienne, salle de bain ou chambre, naturel.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A natural UGC photo of a daily routine moment with the product. The person holds or uses the product in a bathroom, vanity or bedroom, looking refreshed and relaxed, with real-life details around. Casual phone camera look, natural light, authentic and not staged.',
    variations: [
      'in front of the bathroom mirror, morning light',
      'at a simple vanity with a few everyday items',
      'wearing a robe, hair in a towel',
      'by the window with a cup of coffee',
      'evening routine with warm lamp light',
      'talking to the camera while holding the product'
    ]
  },
  {
    id: 'ugc-review',
    group: 'ugc',
    name: 'Avis / témoignage',
    icon: '🗣️',
    desc: 'Image arrêtée d’une vidéo témoignage : le produit est présenté à la caméra.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A still frame from a UGC testimonial video: the person sits or stands close to the camera, holding the product up next to their face and looking straight into the lens as if telling their audience about it. Casual home setting, approachable expression, phone camera realism, natural light.',
    variations: [
      'sitting on the sofa, mid-sentence',
      'leaning on the kitchen counter',
      'in a parked car, clearly parked',
      'at a desk with headphones around the neck',
      'in the bathroom, ready for the routine',
      'on a balcony in daylight'
    ]
  },
  {
    id: 'ugc-outdoor',
    group: 'ugc',
    name: 'Extérieur',
    icon: '🌤️',
    desc: 'Café, parc, rue : le produit en situation, lumière du jour.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A candid UGC-style photo outdoors: the person holds the product while out and about, real street, café or park setting, natural daylight, handheld phone photo, authentic and not staged, background naturally blurred.',
    variations: [
      'café terrace table, sunny day',
      'park bench, green background',
      'walking on a city sidewalk, mid-step',
      'lake or beach at golden hour',
      'balcony or rooftop terrace',
      'outside a shop, casual city scene'
    ]
  },
  {
    id: 'ugc-desk',
    group: 'ugc',
    name: 'Bureau',
    icon: '💻',
    desc: 'Poste de travail à la maison, produit posé ou tenu à côté de l’ordinateur.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A candid UGC photo at a home desk: the person sits at their workspace with a laptop, the product placed prominently in frame (in hand or beside the keyboard). Casual work-from-home atmosphere with a mug, notebook and simple decor. Handheld phone realism, natural window light.',
    variations: [
      'working at the desk, product in hand',
      'desk setup with laptop and coffee, product in front',
      'mid-break, holding the product up to camera',
      'cosy home office with warm lamp',
      'leaning back in a chair, product beside the face',
      'over-the-shoulder view of the desk'
    ]
  },
  {
    id: 'ugc-kitchen',
    group: 'ugc',
    name: 'Cuisine',
    icon: '🍳',
    desc: 'En train de cuisiner ou de préparer, produit à la main.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A real-life UGC photo in a kitchen: the person holds the product while preparing something, with natural kitchen details and warm daylight around. Phone camera realism, authentic, not a commercial set.',
    variations: [
      'at the counter with fresh ingredients',
      'standing by the fridge, casual look',
      'cooking, holding the product up',
      'breakfast table scene with coffee',
      'quick pause by the sink, daylight',
      'tasting something with the product beside'
    ]
  },
  {
    id: 'ugc-car',
    group: 'ugc',
    name: 'Voiture',
    icon: '🚗',
    desc: 'Selfie dans une voiture à l’arrêt, lumière du jour, ambiance décontractée.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A casual selfie-style UGC photo inside a parked car: the person holds the product and looks at the camera, seatbelt visible, daylight through the windows, phone front-camera look, authentic. The car is parked and nobody is driving.',
    variations: [
      'parked car, morning light',
      'passenger seat, holding the product up',
      'back seat, playful mood',
      'parked outside a café',
      'parked car at golden hour',
      'windshield light, relaxed expression'
    ]
  },
  {
    id: 'ugc-sport',
    group: 'ugc',
    name: 'Sport',
    icon: '🏃',
    desc: 'Après le sport, en tenue de sport, produit à la main.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A candid UGC photo in an active context: the person in workout clothes, in a gym or outdoors after exercise, holds the product, slightly flushed and energetic, authentic and naturally lit, phone camera realism.',
    variations: [
      'sitting on a gym bench',
      'park after a run',
      'home workout mat in the living room',
      'hiking trail, daylight',
      'at the gym locker area, water bottle nearby',
      'post-workout stretch, holding the product'
    ]
  },
  {
    id: 'ugc-friends',
    group: 'ugc',
    name: 'Entre amis',
    icon: '🥂',
    desc: 'Moment social vrai, produit visible sur la table ou en main.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A candid social UGC photo: the person and a friend hang out naturally, the product visible in hand or on the table in the foreground. Genuine, fun, unposed moment in a real-life setting, natural light, handheld phone photo. The friend must be a plausible ordinary person, never a celebrity.',
    variations: [
      'café table with two drinks',
      'picnic blanket in a park',
      'living room movie night',
      'rooftop at sunset',
      'kitchen hangout, snack on the counter',
      'shopping street walk, bag in hand'
    ]
  },

  // ---------------------------- PUB ----------------------------
  {
    id: 'ad-packshot',
    group: 'ad',
    name: 'Packshot héro',
    icon: '📸',
    desc: 'Le produit seul, mis en scène comme une pub premium.',
    ratio: '3:4',
    usesModel: false,
    refs: ['product'],
    prompt: 'High-end commercial product hero shot: the product is the undisputed hero, centred on a clean seamless studio backdrop that complements its own colors, standing on a minimal surface with a soft realistic shadow. Premium advertising product photography, crisp focus, high detail, careful reflections, generous clean negative space above and below for a future headline, price and logo. No added text.',
    variations: [
      'seamless backdrop, soft shadow, gentle gradient',
      'minimal coloured pedestal',
      'matte stone slab, natural soft light',
      'floating slightly, clean shadow beneath',
      'brushed metal riser, elegant reflection',
      'soft silk drape, quiet luxury mood'
    ]
  },
  {
    id: 'ad-model-product',
    group: 'ad',
    name: 'Modèle + produit',
    icon: '💁',
    desc: 'Portrait pub : le modèle tient le produit, fond propre, lumière pro.',
    ratio: '3:4',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A polished static advertising portrait: the person holds the product near their face or chest and looks at the camera with a confident, approachable expression. Clean bright studio or minimalist interior, professional commercial lighting, crisp advertising photography, the product in sharp focus and clearly recognisable, room for a headline on one side. No added text.',
    variations: [
      'clean pastel seamless backdrop',
      'minimal white studio',
      'modern living room with soft daylight',
      'bold colour-block set matching the product colors',
      'plain backdrop with copy space on the left',
      'soft gradient studio, gentle rim light'
    ]
  },
  {
    id: 'ad-lifestyle',
    group: 'ad',
    name: 'Lifestyle',
    icon: '🌿',
    desc: 'Le produit dans la vraie vie, belle lumière, ambiance désirable.',
    ratio: '3:4',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'An aspirational lifestyle advertising photo: the person naturally uses or holds the product in a beautiful real-life setting that suits the product world, warm natural light, shallow depth of field, polished but believable, editorial commercial photography. The product is clearly visible and in sharp focus, with room for a headline. No added text.',
    variations: [
      'sunlit kitchen',
      'stylish bathroom shelf',
      'outdoor terrace',
      'cosy living room',
      'travel setting',
      'morning routine'
    ]
  },
  {
    id: 'ad-flatlay',
    group: 'ad',
    name: 'Flat lay',
    icon: '🧺',
    desc: 'Vue du dessus : produit + accessoires, beaucoup d’espace pour le texte.',
    ratio: '3:4',
    usesModel: false,
    refs: ['product'],
    prompt: 'A top-down flat lay advertising photo: the product surrounded by a few complementary props, arranged artfully on a clean surface in a palette that matches the product, with plenty of negative space for text. Soft natural shadows, crisp commercial detail, the product label fully visible. No added text.',
    variations: [
      'white stone surface',
      'pastel paper background',
      'linen fabric',
      'light wooden table',
      'summer props, citrus and leaves',
      'minimal one-prop composition'
    ]
  },
  {
    id: 'ad-offer',
    group: 'ad',
    name: 'Offre / promo',
    icon: '🏷️',
    desc: 'Visuel promotionnel coloré avec de la place pour prix et accroche.',
    ratio: '3:4',
    usesModel: false,
    refs: ['product'],
    prompt: 'A bold promotional ad visual: the product large and dramatically lit against a vibrant colour-blocked background, dynamic but clean composition with geometric shapes, strong contrast, generous empty areas for a promotional headline, price and CTA to be added later. Premium retail advertising style, no text.',
    variations: [
      'vibrant gradient background',
      'bold colour-block frames',
      'diagonal composition, spotlight',
      'tasteful sale energy with paper shapes',
      'split colour background, product centered',
      'dramatic spotlight and shadow'
    ]
  },
  {
    id: 'ad-story',
    group: 'ad',
    name: 'Story 9:16',
    icon: '📱',
    desc: 'Composition plein écran pour Stories / Reels, zones libres pour le texte.',
    ratio: '9:16',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A vertical 9:16 story advertising image: a striking composition with the person and product, designed for a full-screen story. Strong focal point in the middle, clean uncluttered negative space at the top and bottom for text and interface elements, bright commercial lighting, scroll-stopping but believable. No added text.',
    variations: [
      'model holding the product, solid-colour backdrop',
      'product hero with the model slightly behind',
      'split composition, product and person',
      'lifestyle scene with clean text-safe areas',
      'close-up of product with the model smiling',
      'product on a pedestal, model in soft background'
    ]
  },
  {
    id: 'ad-testimonial',
    group: 'ad',
    name: 'Témoignage',
    icon: '⭐',
    desc: 'Portrait chaleureux façon avis client, place libre pour la citation.',
    ratio: '3:4',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A believable testimonial-style ad photo: the person holds the product and smiles warmly at the camera, clean neutral background, bright and trustworthy commercial look, natural skin texture, authentic feeling, with empty space beside the person for a review quote to be added later. No added text.',
    variations: [
      'plain warm-grey backdrop',
      'bright kitchen',
      'sofa at home',
      'minimal studio',
      'outdoor daylight',
      'clean studio, product held at chest height'
    ]
  },
  {
    id: 'ad-benefit',
    group: 'ad',
    name: 'Bénéfice / démo',
    icon: '🎯',
    desc: 'Gros plan d’utilisation ou de détail : texture, application, ouverture.',
    ratio: '3:4',
    usesModel: false,
    refs: ['product'],
    prompt: 'A close-up demonstration ad photo: hands showing the product in use or its key detail (texture, application, opening, pouring), the product label clearly visible, clean background, crisp commercial lighting, macro detail, room for a benefit headline to be added later. No added text.',
    variations: [
      'hands holding the product close-up',
      'texture or product detail macro',
      'texture swatch on a clean surface',
      'pouring or using demo',
      'open cap or lid detail',
      'product beside its key texture'
    ]
  },
  {
    id: 'ad-gift',
    group: 'ad',
    name: 'Coffret / saisonnier',
    icon: '🎁',
    desc: 'Produit offert dans une ambiance de fête ou de cadeau.',
    ratio: '3:4',
    usesModel: false,
    refs: ['product'],
    prompt: 'A seasonal gift advertising photo: the product presented as a gift with tasteful seasonal props and warm lights, premium mood, clean background with space for a headline, commercial product photography. The product itself stays exactly as the reference, only the set around it changes. No added text.',
    variations: [
      'festive holiday lights',
      'birthday celebration',
      'warm Valentine tones',
      'summer gifting',
      'elegant ribbon and wrapping paper',
      'soft candlelight and evergreen sprigs'
    ]
  },
  {
    id: 'ad-ingredient',
    group: 'ad',
    name: 'Ingrédients / texture',
    icon: '🧪',
    desc: 'Produit accompagné d’ingrédients ou de textures, style éditorial.',
    ratio: '3:4',
    usesModel: false,
    refs: ['product'],
    prompt: 'A clean editorial ad photo showing the product with fresh related texture or ingredient elements if relevant, arranged on a natural surface, macro detail, bright airy light, commercial quality, generous negative space. No added text.',
    variations: [
      'ingredients arranged around the product',
      'water splash',
      'texture smear on a clean surface',
      'leaves and raw natural elements',
      'clean minimal composition',
      'powder or droplets, macro'
    ]
  },
  {
    id: 'ad-banner',
    group: 'ad',
    name: 'Bannière / couverture',
    icon: '🖼️',
    desc: 'Format horizontal large pour bannière, couverture ou site.',
    ratio: '16:9',
    usesModel: false,
    refs: ['model', 'product'],
    prompt: 'A wide horizontal brand banner: the product hero, and the person if a model reference is provided, in a strong horizontal layout, clear empty area on one side for a brand logo and headline, commercial lighting, campaign quality. No added text.',
    variations: [
      'clean studio banner',
      'lifestyle banner with natural light',
      'colour-block banner',
      'product on the right, clean space on the left',
      'person on the left, product on the right',
      'minimal wide banner, soft shadows'
    ]
  },
  {
    id: 'ad-split',
    group: 'ad',
    name: 'Problème / solution',
    icon: '↔️',
    desc: 'Diptych avant/après : le problème d’un côté, le produit de l’autre.',
    ratio: '3:4',
    usesModel: true,
    refs: ['model', 'product'],
    prompt: 'A split-screen problem and solution advertising composition: two vertical panels separated by a clean centre line. Left panel: a relatable everyday problem or frustration. Right panel: the same person looking relieved or happy while holding the product. Same person in both panels, bright clean commercial photography, no text. Keep the change believable and avoid any physical or medical transformation.',
    caution: 'Pas de transformation corporelle ni de promesse santé. Reste honnête et conforme aux règles publicitaires.',
    variations: [
      'cluttered environment vs tidy environment',
      'stressed face vs relaxed face, same person',
      'before and after the routine, no body changes',
      'messy counter vs calm counter',
      'grey mood vs bright mood',
      'everyday problem vs easy solution'
    ]
  }
];

const FORMAT_BY_ID = Object.fromEntries(FORMATS.map(f => [f.id, f]));

/* ============================================================
   PACKS — des séries prêtes à vendre (1 visuel par format).
   ============================================================ */
const PACKS = [
  {
    id: 'pack-test-ugc',
    name: 'Pack Test UGC',
    icon: '🧪',
    price: '49 €',
    desc: '6 photos UGC différentes pour tester 6 accroches en pub.',
    formats: ['ugc-selfie-bed', 'ugc-mirror', 'ugc-pov-product', 'ugc-unboxing', 'ugc-routine', 'ugc-review']
  },
  {
    id: 'pack-createur',
    name: 'Pack Créateur',
    icon: '🎥',
    price: '79 €',
    desc: '10 photos UGC variées pour nourrir un feed ou une campagne.',
    formats: ['ugc-selfie-bed', 'ugc-car', 'ugc-mirror', 'ugc-pov-product', 'ugc-unboxing', 'ugc-routine', 'ugc-review', 'ugc-kitchen', 'ugc-desk', 'ugc-outdoor']
  },
  {
    id: 'pack-pub-meta',
    name: 'Pack Pub Meta',
    icon: '📣',
    price: '99 €',
    desc: '8 visuels publicitaires statiques prêts à tester sur Meta.',
    formats: ['ad-packshot', 'ad-model-product', 'ad-lifestyle', 'ad-flatlay', 'ad-offer', 'ad-story', 'ad-testimonial', 'ad-benefit']
  },
  {
    id: 'pack-pub-complete',
    name: 'Pack Pub complète',
    icon: '🏁',
    price: '149 €',
    desc: 'Les 12 styles de pub statique du studio, du packshot au témoignage.',
    formats: ['ad-packshot', 'ad-model-product', 'ad-lifestyle', 'ad-flatlay', 'ad-offer', 'ad-story', 'ad-testimonial', 'ad-benefit', 'ad-gift', 'ad-ingredient', 'ad-banner', 'ad-split']
  },
  {
    id: 'pack-lancement',
    name: 'Pack Lancement',
    icon: '🚀',
    price: '199 €',
    desc: '12 visuels mixtes UGC + pub pour un lancement complet.',
    formats: ['ugc-selfie-bed', 'ugc-mirror', 'ugc-review', 'ugc-pov-product', 'ad-packshot', 'ad-model-product', 'ad-lifestyle', 'ad-offer', 'ad-story', 'ad-testimonial', 'ad-flatlay', 'ad-benefit']
  }
];

const PACK_BY_ID = Object.fromEntries(PACKS.map(p => [p.id, p]));

/* ============================================================
   OFFRES À VENDRE — exemples de tarifs, à adapter.
   ============================================================ */
const OFFERS = [
  {
    id: 'pack-test-ugc',
    title: 'Essai UGC',
    price: '49 €',
    detail: '6 photos UGC différentes, livrées en 9:16 et prêtes à poster.'
  },
  {
    id: 'pack-createur',
    title: 'Pack Créateur',
    price: '79 €',
    detail: '10 photos UGC variées pour un feed ou une petite campagne.'
  },
  {
    id: 'pack-pub-meta',
    title: 'Pack Pub Meta',
    price: '99 €',
    detail: '8 visuels publicitaires statiques pour tester plusieurs angles.'
  },
  {
    id: 'pack-lancement',
    title: 'Pack Lancement',
    price: '199 €',
    detail: '12 visuels mixtes UGC + pub, avec les textes de pub générés.'
  }
];

/* ============================================================
   TEXTES MÉTIER (onglet Vendre) — à copier / adapter.
   ============================================================ */
const PITCH_DM = `Bonjour [Marque] ! Je crée des visuels UGC et des pubs statiques pour des marques comme la vôtre. Je peux vous livrer [nombre] visuels prêts à poster (UGC + formats pub), avec accroches et légendes, en 48 h. Je vous montre 2 exemples gratuitement sur votre produit ?`;

const PITCH_EMAIL = `Objet : Des visuels UGC prêts à poster pour [Marque]

Bonjour [Prénom],

Je crée des visuels UGC et des publicités statiques pour marques en ligne. Pour [Marque], je peux produire un pack de [nombre] visuels cohérents avec votre produit : photos façon UGC (selfie, miroir, unboxing, avis) et visuels publicitaires (packshot, lifestyle, offre, story), livrés en haute résolution et prêts à poster.

Ce que vous recevez :
- [nombre] visuels aux formats adaptés à Instagram / TikTok / Meta
- 3 accroches, 2 légendes, un titre et un CTA
- Une livraison en 48 h, avec une retouche gratuite par visuel

Tarif : [prix] € pour ce pack. Je peux vous envoyer un échantillon gratuit sur votre produit avant de commencer.

Disponible pour un échange rapide cette semaine ?

[Prénom]
[Lien vers ton portfolio / Instagram]`;

const CHECKLIST = [
  'Droits à l’image : n’utilise que des visages que tu as le droit d’utiliser (modèles avec autorisation, photos fournies par la marque, ou personnes générées par IA).',
  'Pas de promesses santé, minceur, guérison ou garantie de résultat : elles font refuser les pubs et peuvent être interdites.',
  'Si tu publies une collaboration rémunérée, ajoute la mention #pub ou #partenariat.',
  'N’utilise pas un visuel IA comme faux témoignage : un client doit croire qu’il s’agit d’une vraie personne qui a vraiment utilisé le produit.',
  'Si la plateforme le demande, signale le contenu comme généré ou retouché par IA.',
  'Vérifie l’orthographe et les prix des textes que tu ajoutes sur les visuels.',
  'Teste plusieurs accroches et plusieurs visuels : garde ce qui marche, relance ce qui fonctionne.',
  'Les prix d’exemple sont des suggestions : adapte-les à ton marché et à la valeur que tu apportes.',
  'Pour une marque, demande toujours une photo produit nette et récente avant de lancer la génération.'
];

const WHITE_LABEL_NOTE = 'Les visuels sont générés avec l’IA : vérifie les mains, les textes sur les étiquettes et la ressemblance du produit avant de les livrer ou de les publier.';

/* ============================================================
   VIDÉO — l'image de départ est générée avec un format photo,
   puis animée en 720P avec Agnes Video 2.5 Flash (4 à 12 s).
   ============================================================ */
const VIDEO_RATIOS = ['9:16', '3:4', '1:1', '16:9', '4:3', '21:9'];
const VIDEO_DURATIONS = ['4', '5', '6', '7', '8', '10', '12'];

const VIDEO_MOTIONS = [
  {
    id: 'natural',
    name: 'Naturel (UGC)',
    desc: 'Mouvement discret à la main, gestes et sourires naturels.',
    prompt: 'Subtle, natural handheld camera movement. The subject moves casually with small head movements, a relaxed expression and a small natural hand gesture while holding the product. Keep the action understated and authentic, like a real UGC clip. Avoid large camera moves.'
  },
  {
    id: 'present',
    name: 'Présentation produit',
    desc: 'Le modèle montre et tourne doucement le produit.',
    prompt: 'The person gently lifts the product slightly toward the camera as if presenting it, turns it a little so the label is readable, then looks back at the camera with a natural smile. A slight handheld push-in. Keep the product label and shape consistent.'
  },
  {
    id: 'unbox',
    name: 'Unboxing',
    desc: 'Ouverture du colis, découverte et produit en main.',
    prompt: 'Hands naturally open the packaging, lift the product out, turn it to show the label, and the person looks at it with a pleased expression. A slight push-in. Keep the packaging and product consistent with the first frame.'
  },
  {
    id: 'pushin',
    name: 'Travelling avant',
    desc: 'Zoom cinématique doux vers le sujet.',
    prompt: 'Slow, smooth cinematic push-in toward the subject with gentle parallax. The person makes subtle, natural movements and looks at the camera. Shallow depth of field, premium commercial feel, steady motion.'
  },
  {
    id: 'lifestyle',
    name: 'Lifestyle',
    desc: 'Mouvement naturel du décor et du sujet.',
    prompt: 'Smooth cinematic tracking movement with a gentle handheld feel. Natural motion in the environment (hair, fabric, leaves, light) and natural actions appropriate to the scene. The subject and the product stay consistent with the first frame.'
  },
  {
    id: 'orbit',
    name: 'Orbite produit',
    desc: 'Rotation lente autour du produit, façon packshot.',
    prompt: 'Product hero shot: the camera slowly orbits the product while the product stays perfectly still. Soft studio light sweeps across the packaging, with subtle realistic reflections. Do not change the label, shape, colors or position of the product.'
  },
  {
    id: 'demo',
    name: 'Démo / macro',
    desc: 'Gros plan d’utilisation, de texture ou de détail.',
    prompt: 'Close-up demonstration: hands use the product with natural movement (opening, applying, pouring or turning it), with a macro push-in. The label remains visible and the product stays consistent with the first frame.'
  },
  {
    id: 'dolly',
    name: 'Recul cinématique',
    desc: 'Plan large : la caméra recule doucement et révèle le décor.',
    prompt: 'Slow smooth pull-back revealing more of the environment, with natural subject movement and subtle parallax. Cinematic lighting, steady camera, consistent subject and product.'
  }
];
