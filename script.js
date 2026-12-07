/* ================================================================
   HAKK GROUP POS — մաքուր JavaScript, առանց framework-ների
   Տվյալները պահվում են localStorage-ում. ցուցադրական համակարգ է։
   ================================================================ */
(() => {
  "use strict";

  // Յուրաքանչյուր ադմինի տվյալները պահվում են իր սեփական անվանատարածքում։
  const SHARED_CLOUD_SYNC_V1 = true;
  const ACCOUNTS_KEY = "buildmart_pos_accounts_v2";
  const SHARED_DATA_KEY = "buildmart_pos_shared_state_v1";
  const sharedStorageKey = () => SHARED_DATA_KEY;
  let STORAGE_KEY = null;
  let signedInAdmin = null;
  const adminStorageKey = (_id) => SHARED_DATA_KEY;
  const isMasterAdmin = () =>
    Boolean(signedInAdmin && (signedInAdmin.role === "master" || signedInAdmin.id === "admin1"));
  function requireMasterAdmin(actionLabel = "Այս գործողությունը") {
    if (isMasterAdmin()) return true;
    toast(`${actionLabel} հասանելի է միայն Մայր ադմինին։`, "error");
    return false;
  }

  const CATEGORIES = [
    "Ցեմենտ և խառնուրդներ",
    "Էլեկտրագործիքներ",
    "Թիթեղներ",
    "Ներկեր",
    "Խողովակներ",
    "Ամրակներ",
    "Մետաղներ",
    "Աղյուս և բլոկ",
    "Սալիկներ",
    "Մեկուսացում",
    "Էլեկտրական նյութեր",
    "Այլ",
  ];
  // Իրական լուսանկարներ Wikimedia Commons-ից։ Պահպանված վերբեռնած լուսանկարները չենք փոխում։
  const PRODUCT_PHOTOS = {
    p01: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Portland%20Cement%20Bags.jpg?width=640",
    p02: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Hammer%20drill-1.jpg?width=640",
    p03: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Dry%20wall.jpg?width=640",
    p04: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Paint%20bucket%20and%20brush.jpg?width=640",
    p05: "https://commons.wikimedia.org/wiki/Special:Redirect/file/UPVC%20pipe%20and%20fitting.jpg?width=640",
    p06: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Various%20Screws%20and%20Anchors%20%2851942422426%29.jpg?width=640",
    p07: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Cement%20bags.jpg?width=640",
    p08: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Betonstahl.jpg?width=640",
    p09: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Red%20Brick%20Wall%20and%20Stacked%20Bricks.jpg?width=640",
    p10: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Construction%20tiles.JPG?width=640",
    p11: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Rockwool%20Insulation.jpg?width=640",
    p12: "https://commons.wikimedia.org/wiki/Special:Redirect/file/White%20primer%20bucket.jpg?width=640",
    p13: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Wooden%20electric%20wire%20coil.jpg?width=640",
    p14: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Steel%20studs1.jpg?width=640",
    p15: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Silicone%20sealant.jpg?width=640",
    p16: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Sand%20Pile.jpg?width=640",
  };
  const UNITS = [
    "հատ",
    "պարկ",
    "մետր",
    "կգ",
    "լիտր",
    "տուփ",
    "գլան",
    "մ²",
    "մ³",
  ];
  const moneyFormat = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  });
  const $ = (id) => document.getElementById(id);
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const money = (value) =>
    `${moneyFormat.format(Math.round(Number(value) || 0)).replace(/,/g, " ")} ֏`;
  const num = (value) =>
    moneyFormat.format(Math.round(Number(value) || 0)).replace(/,/g, " ");
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const deepCopy = (value) => JSON.parse(JSON.stringify(value));
  const makeId = (prefix) =>
    `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  // Ամիսները ձեռքով ենք ձևաչափում, որպեսզի հայերենը պահպանվի նաև
  // այն բրաուզերներում, որտեղ hy-AM locale-ը հասանելի չէ։
  const ARMENIAN_MONTHS = [
    "հունվարի",
    "փետրվարի",
    "մարտի",
    "ապրիլի",
    "մայիսի",
    "հունիսի",
    "հուլիսի",
    "օգոստոսի",
    "սեպտեմբերի",
    "հոկտեմբերի",
    "նոյեմբերի",
    "դեկտեմբերի",
  ];
  const armenianDate = (value, withTime = false) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Ամսաթիվ նշված չէ";
    const day = date.getDate(),
      month = ARMENIAN_MONTHS[date.getMonth()],
      year = date.getFullYear();
    const base = `${day} ${month}, ${year}`;
    return withTime
      ? `${base} · ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
      : base;
  };
  const dateFormat = (value) => armenianDate(value, true);
  const shortDate = (value) => armenianDate(value, false);
  const todayMatch = (value) =>
    new Date(value).toDateString() === new Date().toDateString();
  const ago = (dayCount) =>
    new Date(Date.now() - dayCount * 86400000).toISOString();
  const initials = (name) =>
    String(name || "Հ")
      .replace(/[«»"']/g, "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((x) => x[0] || "")
      .join("")
      .toUpperCase();

  // Սեփական SVG պատկերակներ. ինտերնետային գրադարան պետք չէ։
  const paths = {
    "layout-dashboard":
      '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    receipt:
      '<path d="M4 3h16v18l-4-2-4 2-4-2-4 2V3Z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    wallet:
      '<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M3 10h18M16 15h2M6 6V4a2 2 0 0 1 2-2h10"/>',
    boxes:
      '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9M8 5.25l8 4.5"/>',
    download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v4h16v-4"/>',
    upload: '<path d="M12 16V4m0 0 4 4m-4-4-4 4M4 17v4h16v-4"/>',
    "refresh-cw":
      '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9a7 7 0 0 1 12.9-2L20 12M4 12l1.6 5A7 7 0 0 0 18.5 15"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    "user-plus":
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M20 8v6m-3-3h6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    search: '<circle cx="10.7" cy="10.7" r="6.7"/><path d="m16 16 5 5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    "check-circle": '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    "shopping-cart":
      '<circle cx="9" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 3h2l2.5 13h13l2-9H5"/>',
    "sliders-horizontal":
      '<path d="M4 7h8M16 7h4M4 17h4M12 17h8"/><circle cx="14" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    "credit-card":
      '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 3"/>',
    "alert-triangle":
      '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5M12 17h.01"/>',
    package:
      '<path d="m3 7 9-5 9 5v10l-9 5-9-5V7Z"/><path d="m3 7 9 5 9-5M12 12v10"/>',
    "trending-up": '<path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>',
    "arrow-right": '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    "arrow-left": '<path d="M20 12H4m6-6-6 6 6 6"/>',
    printer:
      '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 15h12v6H6zM17 12h1"/>',
    edit: '<path d="M12 20h9M3 17l1 4 4-1L20 8l-5-5L3 17Z"/>',
    phone:
      '<path d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM11 18h2"/>',
    "map-pin":
      '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    image:
      '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m21 16-5-5-10 10"/>',
    "file-text":
      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
    building:
      '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 12h1M14 12h1M10 21v-5h4v5"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>',
    save: '<path d="M4 3h14l3 3v15H3V3h1Z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/>',
    "badge-percent":
      '<path d="M11 3h2l2 2 3-.1 1 3 2 2-1 3 1 3-2 2-1 3-3-.1-2 2h-2l-2-2-3 .1-1-3-2-2 1-3-1-3 2-2 1-3 3 .1 2-2Z"/><path d="m8 16 8-8M8 8h.01M16 16h.01"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "rotate-ccw": '<path d="M3 11a9 9 0 1 0 3-6M3 3v6h6"/>',
    "shield-check":
      '<path d="m12 2 8 4v6c0 5-3.3 8.2-8 10-4.7-1.8-8-5-8-10V6l8-4Z"/><path d="m8.5 12 2.4 2.4L16 9"/>',
    "circle-help":
      '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5M12 17h.01"/>',
    layers:
      '<path d="m12 2 10 6-10 6L2 8l10-6ZM2 12l10 6 10-6M2 16l10 6 10-6"/>',
  };
  function icon(name, size = 20) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.package}</svg>`;
  }
  document.querySelectorAll("[data-icon]").forEach((el) => {
    el.innerHTML = icon(el.dataset.icon);
  });

  // Ցուցադրական ապրանքներ։ Գներն ու մնացորդները օրինակներ են։
  const rawProducts = [
    [
      "p01",
      "Ցեմենտ M500 · 50 կգ",
      "Ցեմենտ և խառնուրդներ",
      3500,
      "պարկ",
      84,
      18,
      "CM-500",
      "Ամուր պորտլանդցեմենտ՝ բետոնի և շինարարական խառնուրդների համար։",
      { Դաս: "M500", Քաշ: "50 կգ", Կիրառում: "Բետոն, հիմքեր" },
    ],
    [
      "p02",
      "Պերֆորատոր Bosch GBH",
      "Էլեկտրագործիքներ",
      84500,
      "հատ",
      7,
      3,
      "TL-102",
      "Հարվածային պերֆորատոր՝ բետոնի, աղյուսի և քարի հորատման համար։",
      { Հզորություն: "800 Վտ", Ամրակ: "SDS-plus", Ռեժիմ: "3 ռեժիմ" },
    ],
    [
      "p03",
      "Գիպսակարտոն 12.5 մմ",
      "Թիթեղներ",
      4900,
      "հատ",
      46,
      12,
      "BR-205",
      "Պատի և առաստաղի հարթեցման գիպսակարտոնե թիթեղ։",
      { Չափս: "1200 × 2500 մմ", Հաստություն: "12.5 մմ", Տեսակ: "Ստանդարտ" },
    ],
    [
      "p04",
      "Ներքին ներկ · 10 լ",
      "Ներկեր",
      12900,
      "հատ",
      27,
      8,
      "PT-310",
      "Ջրային հիմքով ներկ ներքին հարդարման աշխատանքների համար։",
      { Ծավալ: "10 լիտր", Գույն: "Սպիտակ", Մակերես: "Ներքին պատեր" },
    ],
    [
      "p05",
      "PVC խողովակ Ø 25 մմ",
      "Խողովակներ",
      1950,
      "մետր",
      92,
      20,
      "PP-425",
      "Պոլիպրոպիլենային խողովակ՝ ջրամատակարարման համակարգի համար։",
      { Տրամագիծ: "25 մմ", Նյութ: "PPR", Նպատակ: "Ջրամատակարարում" },
    ],
    [
      "p06",
      "Պտուտակներ 4×50 մմ",
      "Ամրակներ",
      4300,
      "տուփ",
      13,
      15,
      "FX-529",
      "Համընդհանուր պտուտակների փաթեթ՝ փայտե և մետաղական աշխատանքների համար։",
      { Չափս: "4 × 50 մմ", Փաթեթ: "500 հատ", Ծածկույթ: "Ցինկապատ" },
    ],
    [
      "p07",
      "Սալիկի սոսինձ · 25 կգ",
      "Ցեմենտ և խառնուրդներ",
      3600,
      "պարկ",
      37,
      10,
      "AD-632",
      "Կերամիկական սալիկների ամրացման բարձր կպչունությամբ խառնուրդ։",
      { Քաշ: "25 կգ", Տեսակ: "Ցեմենտային", Կիրառում: "Սալիկապատում" },
    ],
    [
      "p08",
      "Արմատուրա Ø 12 մմ",
      "Մետաղներ",
      780,
      "մետր",
      180,
      30,
      "MT-710",
      "Պողպատե ամրան՝ բետոնե կառուցվածքների ամրացման համար։",
      { Տրամագիծ: "12 մմ", Նյութ: "Պողպատ", Տեսակ: "Ռիբավոր" },
    ],
    [
      "p09",
      "Կարմիր շինարարական աղյուս",
      "Աղյուս և բլոկ",
      180,
      "հատ",
      1240,
      120,
      "BK-814",
      "Թրծված կարմիր աղյուս՝ միջնապատերի և պատերի կառուցման համար։",
      { Գույն: "Կարմիր", Տեսակ: "Կերամիկական", Կիրառում: "Պատեր" },
    ],
    [
      "p10",
      "Կերամիկական սալիկ 60×60",
      "Սալիկներ",
      6900,
      "մ²",
      56,
      12,
      "TL-909",
      "Դիմացկուն հատակի սալիկ՝ բնական քարի տեսքով։",
      { Չափս: "60 × 60 սմ", Մակերես: "Մատ", Կիրառում: "Հատակ" },
    ],
    [
      "p11",
      "Քարե բամբակ · 5 սմ",
      "Մեկուսացում",
      5800,
      "մ²",
      9,
      12,
      "IN-113",
      "Ջերմա և ձայնամեկուսացնող քարե բամբակ՝ պատերի և տանիքների համար։",
      {
        Հաստություն: "50 մմ",
        Նյութ: "Քարե բամբակ",
        Կիրառում: "Ջերմամեկուսացում",
      },
    ],
    [
      "p12",
      "Խորը ներթափանցման գրունտ",
      "Ներկեր",
      7900,
      "հատ",
      19,
      6,
      "PT-215",
      "Մակերեսների նախապատրաստման գրունտ՝ ներկելուց առաջ։",
      { Ծավալ: "10 լիտր", Հիմք: "Ջրային", Կիրառում: "Պատեր, առաստաղներ" },
    ],
    [
      "p13",
      "Էլեկտրական մալուխ 3×2.5",
      "Էլեկտրական նյութեր",
      650,
      "մետր",
      230,
      40,
      "EL-416",
      "Պղնձե էլեկտրական մալուխ բնակելի և առևտրային տեղադրման համար։",
      { Երակներ: "3", Հատույթ: "2.5 մմ²", Նյութ: "Պղինձ" },
    ],
    [
      "p14",
      "Մետաղական պրոֆիլ UD 27",
      "Մետաղներ",
      1450,
      "հատ",
      62,
      20,
      "MT-519",
      "Գիպսակարտոնի կառուցվածքների ուղղորդող պրոֆիլ։",
      { Երկարություն: "3 մ", Տեսակ: "UD 27", Նյութ: "Ցինկապատ մետաղ" },
    ],
    [
      "p15",
      "Սիլիկոնային հերմետիկ",
      "Այլ",
      2400,
      "հատ",
      0,
      10,
      "SL-615",
      "Խոնավադիմացկուն հերմետիկ՝ ճեղքերի և միացումների համար։",
      { Ծավալ: "280 մլ", Գույն: "Թափանցիկ", Հատկություն: "Խոնավադիմացկուն" },
    ],
    [
      "p16",
      "Լվացված ավազ · 1 մ³",
      "Ցեմենտ և խառնուրդներ",
      12500,
      "մ³",
      24,
      6,
      "GR-720",
      "Մաքուր լվացված շինարարական ավազ՝ շաղախների և բետոնի համար։",
      { Միավոր: "1 մ³", Տեսակ: "Լվացված", Կիրառում: "Շաղախ, բետոն" },
    ],
  ];

  // Դատարկ վիճակ՝ ռեստարտից կամ մաքրումից հետո հաճախորդները, ապրանքները և մյուս տվյալները ջնջվում են։
  function emptyState() {
    return {
      version: 1,
      products: [],
      customers: [],
      orders: [],
      drafts: {},
      activeCustomerId: null,
      stockMovements: [],
      activities: [],
      admins: [],
    };
  }

  function freshState() {
    const products = rawProducts.map((p) => ({
      id: p[0],
      name: p[1],
      category: p[2],
      price: p[3],
      unit: p[4],
      stock: p[5],
      minStock: p[6],
      sku: p[7],
      description: p[8],
      specs: p[9],
      image: PRODUCT_PHOTOS[p[0]] || `assets/products/${p[0]}.svg`,
    }));
    const customers = [
      {
        id: "c01",
        name: "Արմեն Սարգսյան",
        kind: "Վարպետ",
        phone: "+374 91 123 456",
        address: "Երևան, Կոմիտասի պող.",
        discount: 3,
        note: "Մշտական հաճախորդ",
      },
      {
        id: "c02",
        name: "«ՇինԳրուպ» ՍՊԸ",
        kind: "Կազմակերպություն",
        phone: "+374 10 456 789",
        address: "Երևան, Արշակունյաց պող.",
        discount: 5,
        note: "Մեծածախ պատվերներ",
      },
      {
        id: "c03",
        name: "Կարեն Պետրոսյան",
        kind: "Ֆիզիկական անձ",
        phone: "+374 99 252 525",
        address: "Երևան, Նոր Նորք",
        discount: 0,
        note: "",
      },
      {
        id: "c04",
        name: "Դավիթ Հակոբյան",
        kind: "Վարպետ",
        phone: "+374 93 555 101",
        address: "Երևան, Աջափնյակ",
        discount: 2,
        note: "",
      },
      {
        id: "c05",
        name: "Լիլիթ Մկրտչյան",
        kind: "Ֆիզիկական անձ",
        phone: "+374 95 880 270",
        address: "Երևան, Արաբկիր",
        discount: 0,
        note: "",
      },
    ];
    const sample = (
      id,
      customerId,
      items,
      days,
      discount,
      paidAtOrder,
      payments = [],
    ) => {
      const rows = items.map(([pId, qty]) => {
        const p = products.find((x) => x.id === pId);
        return {
          productId: pId,
          name: p.name,
          sku: p.sku,
          qty,
          unit: p.unit,
          unitPrice: p.price,
        };
      });
      const subtotal = rows.reduce((sum, x) => sum + x.qty * x.unitPrice, 0);
      const discountAmount = Math.round((subtotal * discount) / 100);
      return {
        id,
        customerId,
        items: rows,
        subtotal,
        discountPct: discount,
        discountAmount,
        total: subtotal - discountAmount,
        paidAtOrder,
        payments,
        createdAt: ago(days),
        note: "",
        paymentMode:
          paidAtOrder < subtotal - discountAmount ? "credit" : "paid",
      };
    };
    const orders = [
      sample(
        "BM-1001",
        "c01",
        [
          ["p01", 12],
          ["p09", 100],
        ],
        0,
        0,
        20000,
      ),
      sample(
        "BM-1002",
        "c02",
        [
          ["p04", 4],
          ["p05", 10],
        ],
        1,
        0,
        71100,
      ),
      sample(
        "BM-1003",
        "c03",
        [
          ["p03", 5],
          ["p06", 2],
        ],
        3,
        5,
        10000,
        [
          {
            id: "pay-demo-1",
            amount: 5000,
            date: ago(2),
            note: "Կանխիկ մարում",
          },
        ],
      ),
    ];
    return {
      version: 1,
      products,
      customers,
      orders,
      drafts: {},
      activeCustomerId: null,
      stockMovements: [],
      activities: [],
      admins: [],
    };
  }
  function touchStateTimestamp(target) {
    if (target && typeof target === "object") {
      if (!target.updatedAt) target.updatedAt = new Date().toISOString();
    }
    return target;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyState();
      const loaded = JSON.parse(raw);
      if (
        loaded.version !== 1 ||
        !Array.isArray(loaded.products) ||
        !Array.isArray(loaded.customers) ||
        !Array.isArray(loaded.orders)
      )
        throw new Error("Սխալ տվյալների կառուցվածք");
      for (const p of loaded.products) {
        if (PRODUCT_PHOTOS[p.id] && p.image === `assets/products/${p.id}.svg`)
          p.image = PRODUCT_PHOTOS[p.id];
      }
      return {
        ...emptyState(),
        ...loaded,
        activities: Array.isArray(loaded.activities) ? loaded.activities : [],
        drafts:
          loaded.drafts && typeof loaded.drafts === "object"
            ? loaded.drafts
            : {},
      };
    } catch (e) {
      console.warn("HAKK GROUP: պահպանված տվյալները հնարավոր չէ կարդալ:", e);
      return emptyState();
    }
  }
  let state = null;
  const ui = {
    profileCustomerId: null,
    posStage: "choose",
    view: "pos",
    clientQuery: "",
    productQuery: "",
    category: "all",
    stockOnly: false,
    ordersQuery: "",
    ordersFilter: "all",
    customersQuery: "",
    debtsQuery: "",
    inventoryQuery: "",
    inventoryFilter: "all",
    modalKind: null,
    modalProductId: null,
    modalQty: 1,
    productImage: null,
    pendingImport: null,
    activityMonth: "",
    reportDate: "",
    reportMonth: "",
    reportAdminId: "all",
  };
  let previousFocus = null;
  let toastTimer = 0;

  function productBy(id) {
    return state.products.find((x) => x.id === id);
  }
  function clientBy(id) {
    return state.customers.find((x) => x.id === id);
  }
  function customerOrders(id) {
    return state.orders
      .filter((x) => x.customerId === id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  const methodLabel = (value) =>
    value === "transfer"
      ? "Փոխանցում"
      : value === "cash"
        ? "Կանխիկ"
        : "Նշված չէ";
  function paidAmount(order) {
    return Math.min(
      order.total,
      Math.max(
        0,
        (Number(order.paidAtOrder) || 0) +
          (order.payments || []).reduce(
            (sum, p) => sum + Number(p.amount || 0),
            0,
          ),
      ),
    );
  }
  function orderDebt(order) {
    return Math.max(0, order.total - paidAmount(order));
  }
  function clientDebt(id) {
    return state.orders
      .filter((o) => o.customerId === id)
      .reduce((sum, o) => sum + orderDebt(o), 0);
  }
  function clientSpent(id) {
    return state.orders
      .filter((o) => o.customerId === id)
      .reduce((sum, o) => sum + Number(o.total || 0), 0);
  }
  function totalDebt() {
    return state.orders.reduce((sum, o) => sum + orderDebt(o), 0);
  }
  function paymentState(order) {
    return orderDebt(order) === 0
      ? "paid"
      : paidAmount(order) > 0
        ? "partial"
        : "unpaid";
  }
  function paymentBadge(order) {
    const s = paymentState(order);
    return `<span class="status-pill ${s === "paid" ? "ok" : s === "partial" ? "warn" : "bad"}">${s === "paid" ? "Վճարված" : s === "partial" ? "Մասնակի վճարված" : "Պարտքով"}</span>`;
  }
  function stockKind(p) {
    return p.stock <= 0 ? "out" : p.stock <= p.minStock ? "low" : "ok";
  }
  function stockBadge(p) {
    const k = stockKind(p);
    return `<span class="status-pill ${k === "ok" ? "ok" : k === "low" ? "warn" : "bad"}">${k === "ok" ? "Առկա" : k === "low" ? "Վերջանում է" : "Սպառված"}</span>`;
  }
  function safeImg(src) {
    const s = String(src || "");
    return /^assets\/products\/[a-z0-9-]+\.svg$/.test(s) ||
      /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:Redirect\/file\/[A-Za-z0-9%._-]+\?width=640$/.test(
        s,
      ) ||
      /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(s)
      ? s
      : "assets/products/placeholder.svg";
  }
  function imageTag(product, cls = "", lazy = true) {
    return `<img class="${cls}" src="${esc(safeImg(product.image))}" alt="${esc(product.name)}" onerror="this.onerror=null;this.src='assets/products/placeholder.svg'" ${lazy ? 'loading="lazy"' : ""}>`;
  }
  function normalizeQuery(q) {
    return String(q || "")
      .trim()
      .toLocaleLowerCase("hy-AM");
  }
  function getDraft(id = state.activeCustomerId) {
    const c = clientBy(id);
    return (
      state.drafts[id] || {
        items: [],
        discount: c?.discount || 0,
        mode: "paid",
        paid: 0,
        paymentMethod: "cash",
        note: "",
      }
    );
  }
  function ensureDraft(id = state.activeCustomerId) {
    if (!state.drafts[id]) state.drafts[id] = getDraft(id);
    return state.drafts[id];
  }
  function draftDetails(draft) {
    const items = (draft.items || [])
      .map((item) => ({ ...item, product: productBy(item.productId) }))
      .filter((item) => item.product);
    const subtotal = items.reduce((sum, x) => sum + x.qty * x.product.price, 0);
    const discountPct = clamp(Number(draft.discount) || 0, 0, 100);
    const discountAmount = Math.round((subtotal * discountPct) / 100);
    const total = subtotal - discountAmount;
    const paid = total;
    return {
      items,
      subtotal,
      discountPct,
      discountAmount,
      total,
      paid,
      debt: total - paid,
    };
  }
  let sheetsEnabled = false;
  let syncTimer = null;
  let syncBusy = false;
  let syncDirty = false;
  let syncStatus = "Չմիացված";

  function setSheetsStatus(label, kind = "idle") {
    syncStatus = label;
    const el = document.getElementById("sheets-sync-status");
    if (el) {
      el.textContent = `Google Sheets: ${label}`;
      el.dataset.status = kind;
    }
  }
  async function checkSheets() {
    try {
      const res = await fetch("/api/sheets/status", { cache: "no-store" });
      const data = await res.json();
      sheetsEnabled = Boolean(data.configured);
      setSheetsStatus(
        sheetsEnabled ? "Պատրաստ է" : "Կարգավորված չէ",
        sheetsEnabled ? "ready" : "idle",
      );
    } catch (_) {
      sheetsEnabled = false;
      setSheetsStatus("Սերվերը հասանելի չէ", "error");
    }
  }
  function scheduleSheetsSync() {
    if (!signedInAdmin || !state || !sheetsEnabled) return;
    syncDirty = true;
    clearTimeout(syncTimer);
    setSheetsStatus("Փոփոխությունները սպասում են", "waiting");
    syncTimer = setTimeout(syncToSheets, 1100);
  }
  async function syncToSheets() {
    if (!signedInAdmin || !state || !sheetsEnabled || syncBusy || !syncDirty)
      return;
    syncBusy = true;
    syncDirty = false;
    const account = signedInAdmin.id;
    const snapshot = JSON.stringify({ adminId: account, state });
    setSheetsStatus("Համաժամեցվում է…", "waiting");
    try {
      const response = await fetch("/api/sheets/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: snapshot,
      });
      const data = await response.json();
      if (!response.ok || data.ok !== true)
        throw Error(data.error || "Սխալ պատասխան");
      if (signedInAdmin?.id === account)
        setSheetsStatus("Պահպանված է", "ready");
    } catch (error) {
      console.warn("Sheets sync:", error);
      if (signedInAdmin?.id === account) {
        syncDirty = true;
        setSheetsStatus("Սխալ՝ սեղմեք կրկին", "error");
      }
    } finally {
      syncBusy = false;
      if (syncDirty && signedInAdmin?.id === account) {
        const el = document.getElementById("sheets-sync-status");
        if (el?.dataset.status !== "error")
          syncTimer = setTimeout(syncToSheets, 1200);
      }
    }
  }
  document
    .getElementById("sheets-sync-status")
    ?.addEventListener("click", () => {
      if (!sheetsEnabled) {
        checkSheets();
        return;
      }
      syncDirty = true;
      syncToSheets();
    });
  checkSheets();

  const recordDate = (value) =>
    value ? dateFormat(value) : "Նախկին գրառում · ամսաթիվը հայտնի չէ";
  function activityDiff(before, after, when) {
    const rows = [];
    function log(label, detail, type = "other") {
      rows.push({
        id: makeId("act"),
        at: when,
        admin: signedInAdmin?.name || signedInAdmin?.id || "Ադմին",
        label,
        detail,
        type,
      });
    }
    function compare(key, name, category) {
      const oldMap = new Map((before[key] || []).map((x) => [x.id, x]));
      const newMap = new Map((after[key] || []).map((x) => [x.id, x]));
      for (const [id, item] of newMap) {
        const old = oldMap.get(id);
        if (!old) {
          item.createdAt ||= when;
          item.updatedAt = when;
          log(`${category} ավելացվեց`, item[name] || id, key);
        } else if (
          JSON.stringify({ ...old, updatedAt: null }) !==
          JSON.stringify({ ...item, updatedAt: null })
        ) {
          item.updatedAt = when;
          log(`${category} փոփոխվեց`, item[name] || id, key);
        }
      }
      for (const [id, item] of oldMap)
        if (!newMap.has(id)) log(`${category} ջնջվեց`, item[name] || id, key);
    }
    compare("products", "name", "Ապրանք");
    compare("customers", "name", "Հաճախորդ");
    const oldOrders = new Map((before.orders || []).map((o) => [o.id, o]));
    const newOrders = new Map((after.orders || []).map((o) => [o.id, o]));
    for (const [id, o] of newOrders) {
      const old = oldOrders.get(id);
      const customer =
        after.customers.find((c) => c.id === o.customerId)?.name ||
        before.customers.find((c) => c.id === o.customerId)?.name ||
        "Հաճախորդ";
      if (!old) {
        o.updatedAt = when;
        log(
          "Պատվեր գրանցվեց",
          `${id} · ${customer} · ${money(o.total)}`,
          "orders",
        );
      } else if (
        JSON.stringify({ ...old, updatedAt: null }) !==
        JSON.stringify({ ...o, updatedAt: null })
      ) {
        o.updatedAt = when;
        const paidNow = (o.payments || []).length > (old.payments || []).length;
        const changedDelivery = o.items.find(
          (it, i) => it.deliveryStatus !== old.items[i]?.deliveryStatus,
        );
        const deliveryChanged = !!changedDelivery;
        log(
          paidNow
            ? "Պարտքի մարում"
            : deliveryChanged
              ? "Առաքման կարգավիճակ փոխվեց"
              : "Պատվեր փոփոխվեց",
          `${id} · ${customer} · ${money(o.total)}${deliveryChanged ? " · " + changedDelivery.name + "՝ " + (changedDelivery.deliveryStatus === "arrived" ? "Հասած" : "Ճանապարհին") : ""}`,
          "orders",
        );
      }
    }
    for (const [id] of oldOrders)
      if (!newOrders.has(id)) log("Պատվեր ջնջվեց", id, "orders");
    const oldMoves = new Set((before.stockMovements || []).map((x) => x.id));
    for (const m of after.stockMovements || [])
      if (!oldMoves.has(m.id)) {
        const p =
          after.products.find((x) => x.id === m.productId) ||
          before.products.find((x) => x.id === m.productId);
        log(
          "Պահեստի շարժ",
          `${p?.name || m.productId} · ${m.amount > 0 ? "+" : ""}${m.amount} · ${m.reason || ""}`,
          "stock",
        );
      }
    return rows;
  }
  document.getElementById("activity-month")?.addEventListener("change", (event) => {
    ui.activityMonth = event.target.value;
    renderActivity();
  });
  document.addEventListener("click", (event) => {
    if (event.target.closest('[data-action="activity-clear-filter"]')) {
      ui.activityMonth = "";
      const el = $("activity-month");
      if (el) el.value = "";
      renderActivity();
    }
  });
  function renderActivity() {
    const host = $("activity-list"),
      summary = $("activity-summary");
    if (!host || !summary || !state) return;
    const all = [...(state.activities || [])].sort(
      (a, b) => new Date(b.at) - new Date(a.at),
    );
    const month = ui.activityMonth || "";
    const filtered = month
      ? all.filter((x) => String(x.at || "").slice(0, 7) === month)
      : all;
    summary.textContent = `${filtered.length} գործողություն${month ? " · " + month : ""} · ժամանակը՝ սարքի տեղային ժամային գոտով`;
    host.innerHTML = filtered.length
      ? filtered
          .map(
            (x) =>
              `<article class="activity-entry"><div class="activity-entry-icon">${icon(x.type === "products" ? "package" : x.type === "customers" ? "users" : x.type === "stock" ? "boxes" : "receipt", 18)}</div><div class="activity-entry-body"><strong>${esc(x.label)}</strong><p>${esc(x.detail || "")}</p><small>${esc(x.admin || "Ադմին")}</small></div><time datetime="${esc(x.at)}">${esc(recordDate(x.at))}</time></article>`,
          )
          .join("")
      : '<div class="activity-empty">Այս ամսվա համար գրանցված գործողություններ չկան։ Նախկին գործողությունների ժամանակը հետադարձ կերպով հնարավոր չէ որոշել։</div>';
  }
  function saveChanges(change, message = "") {
    const before = deepCopy(state);
    try {
      change();
      const when = new Date().toISOString();
      const logRows = activityDiff(before, state, when);
      if (logRows.length)
        state.activities = [...logRows, ...(state.activities || [])].slice(
          0,
          2500,
        );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      scheduleSheetsSync();
    } catch (e) {
      state = before;
      toast(
        "Չհաջողվեց պահպանել։ Ստուգեք բրաուզերի ազատ հիշողությունը։",
        "error",
      );
      console.error(e);
      return false;
    }
    renderAll();
      if (typeof ensureManageAdminsButton === "function") ensureManageAdminsButton();
    if (message) toast(message, "success");
    return true;
  }

  async function notifyViber(event, details) {
    if (!signedInAdmin) return;
    try {
      const response = await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId: signedInAdmin.id, event, details }),
      });
      const result = await response.json();
      if (response.ok && result.sent)
        toast("Ծանուցումն ուղարկվեց Viber և Email։", "success");
    } catch (error) {
      console.info(
        "Տեղային Viber սերվերը միացված չէ, տվյալները ուղարկվեցին Google Sheets:",
      );
    }
  }

  function saveQuietly(change) {
    const before = deepCopy(state);
    try {
      change();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      scheduleSheetsSync();
      return true;
    } catch (e) {
      state = before;
      toast(
        "Փոփոխությունը չպահպանվեց։ Ստուգեք բրաուզերի հիշողությունը։",
        "error",
      );
      console.error(e);
      return false;
    }
  }
  function updatePersistentTotal(details = null) {
    const bar = $("persistent-order-total");
    if (!bar) return;
    const active =
      ui.view === "pos" &&
      ui.posStage === "shop" &&
      !!clientBy(state.activeCustomerId);
    bar.classList.toggle("hidden", !active);
    document.body.classList.toggle("has-persistent-total", active);
    if (!active) return;
    const d = details || draftDetails(getDraft());
    $("persistent-total-amount").textContent = money(d.total);
    const count = d.items.reduce((sum, item) => sum + Number(item.qty || 0), 0);
    $("persistent-total-items").textContent =
      `${num(count)} միավոր · զեղչը ներառված է`;
  }

  function refreshCartAmounts() {
    if (!clientBy(state.activeCustomerId)) return;
    const d = draftDetails(getDraft());
    const update = (id, value) => {
      const node = $(id);
      if (node) node.textContent = value;
    };
    update("cart-subtotal", money(d.subtotal));
    update("cart-discount-amount", `− ${money(d.discountAmount)}`);
    update("cart-discount-label", `Զեղչ (${num(d.discountPct)}%)`);
    update("cart-total", money(d.total));
    updatePersistentTotal(d);
    update("cart-new-debt", money(d.debt));
    document.querySelectorAll("[data-cart-line-total]").forEach((node) => {
      const line = d.items.find(
        (item) => item.productId === node.dataset.cartLineTotal,
      );
      if (line) node.textContent = money(line.qty * line.product.price);
    });
  }
  function toast(message, type = "success") {
    const root = $("toast-root");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.innerHTML = `${icon(type === "error" ? "alert-triangle" : type === "success" ? "check-circle" : "info")}<span>${esc(message)}</span>`;
    root.appendChild(el);
    if (root.children.length > 3) root.firstElementChild.remove();
    toastTimer = setTimeout(() => {
      el.remove();
    }, 3800);
  }
  const pageMeta = {
    reports: [
      "Արդյունքներ և վիճակագրություն",
      "Ընտրեք օրը և դիտեք վաճառքը, պատվերները, վճարումները և ապրանքների շարժը։",
    ],
    pos: [
      "Վաճառքի վահանակ",
      "Ընտրեք հաճախորդին, ավելացրեք ապրանքները և գրանցեք վաճառքը։",
    ],
    orders: [
      "Պատվերների պատմություն",
      "Բոլոր գրանցված վաճառքները և տպվող կտրոնները մեկ վայրում։",
    ],
    customers: [
      "Հաճախորդների կառավարում",
      "Անուններ, կոնտակտներ, մշտական զեղչեր և պատվերների պատմություն։",
    ],
    debts: [
      "Պարտքերի հաշվառում",
      "Հետևեք ապառիկ վաճառքներին և գրանցեք պարտքերի մարումները։",
    ],
    stock: [
      "Պահեստի կառավարում",
      "Վերահսկեք շինանյութերի մնացորդները և լրացրեք պահեստը։",
    ],
    activity: [
      "Գործողությունների պատմություն",
      "Ապրանքներ, հաճախորդներ, պատվերներ, պարտքեր և պահեստի շարժ՝ ամսաթվով ու ժամով։",
    ],
  };

  function renderAll() {
    for (const view of [...Object.keys(pageMeta), "customer-profile"])
      $("view-" + view).classList.toggle("hidden", ui.view !== view);
    document.querySelectorAll('[data-action="navigate"]').forEach((button) => {
      const selected = button.dataset.view === ui.view;
      button.classList.toggle("is-current", selected);
      if (selected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    const meta = pageMeta[ui.view] || [
      "Հաճախորդի քարտ",
      "Ապրանքներ, առաքման վիճակ և պատվերների փոփոխություններ",
    ];
    $("page-title").textContent = meta[0];
    $("page-subtitle").textContent = meta[1];
    $("breadcrumb").textContent = meta[0];
    $("today-date").textContent = shortDate(new Date());
    $("side-debt-count").textContent = state.customers.filter(
      (c) => clientDebt(c.id) > 0,
    ).length;
    renderPosStage();
    renderKpis();
    renderReportDetails();
    renderClientsQuick();
    renderCategories();
    renderProducts();
    renderCart();
    renderOrders();
    renderCustomers();
    renderDebts();
    renderStock();
    renderMobileShortcut();
    renderCustomerProfile();
    renderActivity();
    updatePersistentTotal();
    applyRoleRestrictionsToDom();
  }
  function applyRoleRestrictionsToDom() {
    const master = isMasterAdmin();
    document.body.classList.toggle("is-operator-admin", !master);
    document
      .querySelectorAll(
        '[data-action="new-product"], [data-action="new-customer"], [data-action="import-json"], [data-action="reset-data"], [data-action="restock"], [data-action="edit-product"], [data-action="delete-product"], [data-action="delete-customer"], [data-action="edit-customer"], [data-action="remove-order-item"]',
      )
      .forEach((el) => {
        el.style.display = master ? "" : "none";
      });
  }
  function renderPosStage() {
    const customer = clientBy(state.activeCustomerId);
    if (ui.posStage === "shop" && !customer) ui.posStage = "choose";
    const choosing = ui.view === "pos" && ui.posStage === "choose";
    const shopping = ui.view === "pos" && ui.posStage === "shop";
    $("client-picker").classList.toggle("hidden", shopping);
    $("sales-workspace").classList.toggle("hidden", choosing);
    $("selected-customer-bar").classList.toggle("hidden", !shopping);
    if (shopping && customer) {
      const debt = clientDebt(customer.id);
      $("selected-customer-bar").innerHTML =
        `<div class="selected-client-identity"><span class="selected-client-avatar">${esc(initials(customer.name))}</span><div><div class="selected-client-eyebrow">${icon("check-circle", 15)} Ընտրված հաճախորդ</div><strong>${esc(customer.name)}</strong><small>${esc(customer.phone || "Հեռախոս նշված չէ")} · ${debt ? "Պարտք՝ " + money(debt) : "Պարտք չկա"}</small></div></div><button type="button" class="button button-secondary" data-action="change-client">${icon("users")} Փոխել հաճախորդին</button>`;
    }
    if (ui.view === "pos") {
      $("page-title").textContent = choosing
        ? "Ընտրեք հաճախորդին"
        : "Նոր պատվեր";
      $("page-subtitle").textContent = choosing
        ? "Ընտրեք կամ ավելացրեք հաճախորդ, որպեսզի բացվի ապրանքների կատալոգը։"
        : "Ընտրեք ապրանքները և ձևակերպեք պատվերը ընտրված հաճախորդի անունով։";
    }
  }
  function openClientPicker() {
    ui.view = "pos";
    ui.posStage = "choose";
    renderAll();
    closeModal();
    closeMenu();
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(
      () => $("quick-client-search")?.focus({ preventScroll: true }),
      100,
    );
  }
  function localDayKey(value) {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  const selectedReportDate = () => ui.reportDate || localDayKey(new Date());
  const localMonthKey = (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const selectedReportMonth = () => ui.reportMonth || localMonthKey(new Date());
  function computeMonthMetricsFromState(targetState, month) {
    const orders = targetState?.orders || [];
    const monthOrders = orders.filter((o) => localMonthKey(o.createdAt) === month);
    const ordersTotal = monthOrders.reduce(
      (sum, o) => sum + Number(o.total || 0),
      0,
    );
    const paidFromMonthOrders = monthOrders.reduce(
      (sum, o) => sum + paidAmount(o),
      0,
    );
    const monthDebt = monthOrders.reduce((sum, o) => sum + orderDebt(o), 0);

    let actualCollectedInMonth = 0;
    let cashInMonth = 0;
    let transferInMonth = 0;
    let paymentsCount = 0;

    for (const o of orders) {
      if (localMonthKey(o.createdAt) === month) {
        const upfront = Number(o.paidAtOrder || 0);
        actualCollectedInMonth += upfront;
        if (o.paymentMethod === "transfer") transferInMonth += upfront;
        else cashInMonth += upfront;
      }
      for (const p of o.payments || []) {
        if (localMonthKey(p.date) === month) {
          const amt = Number(p.amount || 0);
          actualCollectedInMonth += amt;
          paymentsCount += 1;
          if (p.paymentMethod === "transfer") transferInMonth += amt;
          else cashInMonth += amt;
        }
      }
    }

    return {
      actualCollectedInMonth,
      ordersTotal,
      paidFromMonthOrders,
      monthDebt,
      cashInMonth,
      transferInMonth,
      ordersCount: monthOrders.length,
      paymentsCount,
    };
  }

  function collectAllAdminsMonthlyData(month) {
    const accounts = readRawAccounts();
    const mapById = new Map();

    for (const acc of accounts) {
      mapById.set(acc.id, {
        id: acc.id,
        name: acc.name,
        role: acc.role,
        metrics: {
          actualCollectedInMonth: 0,
          ordersTotal: 0,
          paidFromMonthOrders: 0,
          monthDebt: 0,
          cashInMonth: 0,
          transferInMonth: 0,
          ordersCount: 0,
          paymentsCount: 0,
        },
      });
    }

    for (const stMeta of state?.admins || []) {
      if (stMeta?.id && !mapById.has(stMeta.id)) {
        mapById.set(stMeta.id, {
          id: stMeta.id,
          name: stMeta.name || stMeta.id,
          role: stMeta.role || "operator",
          metrics: {
            actualCollectedInMonth: 0,
            ordersTotal: 0,
            paidFromMonthOrders: 0,
            monthDebt: 0,
            cashInMonth: 0,
            transferInMonth: 0,
            ordersCount: 0,
            paymentsCount: 0,
          },
        });
      }
    }

    for (const [id, entry] of mapById.entries()) {
      let adminState = null;
      if (signedInAdmin?.id === id && state) {
        adminState = state;
      } else {
        try {
          const raw = localStorage.getItem(adminStorageKey(id));
          if (raw) adminState = JSON.parse(raw);
        } catch (_) {}
      }
      if (adminState) {
        entry.metrics = computeMonthMetricsFromState(adminState, month);
      }
    }

    return [...mapById.values()];
  }

  function renderMonthlyAccumulation() {
    const monthInput = $("report-month");
    const host = $("report-monthly-summary");
    const adminSelect = $("report-admin-select");
    const selectedHost = $("report-admin-selected-summary");
    const breakdownHost = $("report-admins-breakdown");
    if (!monthInput || !host || !state) return;

    const month = selectedReportMonth();
    if (monthInput.value !== month) monthInput.value = month;

    const adminRows = collectAllAdminsMonthlyData(month);

    const totalActualCollected = adminRows.reduce(
      (sum, r) => sum + r.metrics.actualCollectedInMonth,
      0,
    );
    const totalOrdersAmount = adminRows.reduce(
      (sum, r) => sum + r.metrics.ordersTotal,
      0,
    );
    const totalPaidFromOrders = adminRows.reduce(
      (sum, r) => sum + r.metrics.paidFromMonthOrders,
      0,
    );
    const totalMonthDebt = adminRows.reduce(
      (sum, r) => sum + r.metrics.monthDebt,
      0,
    );
    const totalCashInMonth = adminRows.reduce(
      (sum, r) => sum + r.metrics.cashInMonth,
      0,
    );
    const totalTransferInMonth = adminRows.reduce(
      (sum, r) => sum + r.metrics.transferInMonth,
      0,
    );

    const blocks = [
      [
        "Բոլոր ադմինների ընդհանուր կուտակված գումարը",
        money(totalActualCollected),
      ],
      ["Ամսվա պատվերների ընդհանուր արժեք", money(totalOrdersAmount)],
      ["Ամսվա պատվերներից վճարված", money(totalPaidFromOrders)],
      ["Ամսվա պատվերների չմարված պարտք", money(totalMonthDebt)],
      ["Կանխիկ մուտք՝ այս ամիս (ընդհանուր)", money(totalCashInMonth)],
      ["Փոխանցումով մուտք՝ այս ամիս (ընդհանուր)", money(totalTransferInMonth)],
    ];

    host.innerHTML = blocks
      .map(
        ([label, value], i) =>
          `<div class="report-detail-card" style="${i === 0 ? "border:1.5px solid var(--accent,#f97316);background:rgba(249,115,22,0.06)" : ""}"><span>${esc(label)}</span><strong style="${i === 0 ? "color:var(--accent,#ea580c);font-size:1.25rem" : ""}">${value}</strong></div>`,
      )
      .join("");

    if (adminSelect) {
      const prev = ui.reportAdminId || "all";
      const validIds = new Set(["all", ...adminRows.map((r) => r.id)]);
      if (!validIds.has(prev)) ui.reportAdminId = "all";

      adminSelect.innerHTML = [
        `<option value="all" ${ui.reportAdminId === "all" ? "selected" : ""}>Բոլոր ադմինները (${adminRows.length})</option>`,
        ...adminRows.map(
          (r) =>
            `<option value="${esc(r.id)}" ${ui.reportAdminId === r.id ? "selected" : ""}>${esc(r.name)} (${r.role === "master" ? "Մայր ադմին" : "Փոքր ադմին"})</option>`,
        ),
      ].join("");
    }

    if (selectedHost) {
      if (ui.reportAdminId && ui.reportAdminId !== "all") {
        const chosen = adminRows.find((r) => r.id === ui.reportAdminId);
        if (chosen) {
          const m = chosen.metrics;
          const adminCards = [
            [
              `${chosen.name} — 1 ամսում կուտակած գումարը`,
              money(m.actualCollectedInMonth),
            ],
            [
              "Պատվերների քանակ / ընդհանուր արժեք",
              `${num(m.ordersCount)} պատվեր · ${money(m.ordersTotal)}`,
            ],
            ["Կանխիկ մուտք (ընտրված ադմին)", money(m.cashInMonth)],
            ["Փոխանցումով մուտք (ընտրված ադմին)", money(m.transferInMonth)],
            ["Մնացած պարտք (այս ամսվա պատվերներից)", money(m.monthDebt)],
          ];
          selectedHost.innerHTML = adminCards
            .map(
              ([label, value], i) =>
                `<div class="report-detail-card" style="${i === 0 ? "border:1.5px solid #0284c7;background:rgba(2,132,199,0.06)" : ""}"><span>${esc(label)}</span><strong style="${i === 0 ? "color:#0369a1;font-size:1.2rem" : ""}">${value}</strong></div>`,
            )
            .join("");
        }
      } else {
        selectedHost.innerHTML = `<div class="report-detail-card"><span>Ընտրված դիտում</span><strong>Բոլոր ադմինները միասին (${money(totalActualCollected)})</strong></div><div class="report-detail-card"><span>Ակտիվ ադմինների քանակ</span><strong>${num(adminRows.length)}</strong></div><div class="report-detail-card"><span>Ամսվա գրանցված պատվերներ</span><strong>${num(adminRows.reduce((s, r) => s + r.metrics.ordersCount, 0))}</strong></div>`;
      }
    }

    if (breakdownHost) {
      breakdownHost.innerHTML = adminRows.length
        ? `<table class="data-table"><thead><tr><th>Ադմին</th><th>Դեր</th><th>Պատվերներ</th><th>Կանխիկ</th><th>Փոխանցում</th><th>1 ամսում կուտակված գումար</th><th>Գործողություն</th></tr></thead><tbody>${adminRows
            .map((r) => {
              const isSelected = ui.reportAdminId === r.id;
              return `<tr style="${isSelected ? "background:rgba(249,115,22,0.06)" : ""}"><td class="cell-primary">${esc(r.name)}</td><td>${esc(r.role === "master" ? "Մայր ադմին" : "Փոքր ադմին")}</td><td>${num(r.metrics.ordersCount)}</td><td>${money(r.metrics.cashInMonth)}</td><td>${money(r.metrics.transferInMonth)}</td><td class="cell-primary" style="color:var(--accent,#ea580c)">${money(r.metrics.actualCollectedInMonth)}</td><td><button type="button" class="button ${isSelected ? "button-primary" : "button-secondary"} table-button" data-action="select-report-admin" data-id="${esc(r.id)}">${isSelected ? "Ընտրված է" : "Դիտել"}</button></td></tr>`;
            })
            .join("")}</tbody></table>`
        : '<div class="report-empty">Ադմինների տվյալներ չկան։</div>';
    }
  }
  function reportDayOrders() {
    const day = selectedReportDate();
    return state.orders.filter((o) => localDayKey(o.createdAt) === day);
  }
  function renderKpis() {
    const daily = reportDayOrders();
    const sales = daily.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const low = state.products.filter((p) => stockKind(p) !== "ok").length;
    const cards = [
      [
        "Ընտրված օրվա վաճառք",
        money(sales),
        `${daily.length} պատվերի ընդհանուր արժեքը`,
        "trending-up",
        "blue",
      ],
      [
        "Գրանցված պատվերներ",
        num(state.orders.length),
        `${daily.length} պատվեր՝ ընտրված օրը`,
        "receipt",
        "orange",
      ],
      [
        "Հաճախորդների պարտք",
        money(totalDebt()),
        "Ընդհանուր չմարված պարտքը՝ այս պահին",
        "wallet",
        "red",
      ],
      [
        "Վերջացող ապրանքներ",
        num(low),
        "Քիչ մնացորդ կամ սպառված՝ այս պահին",
        "alert-triangle",
        "green",
      ],
    ];
    $("kpi-row").innerHTML = cards
      .map(
        ([label, value, description, ico, color]) =>
          `<article class="kpi-card"><div><div class="kpi-label">${label}</div><strong>${value}</strong><div class="kpi-foot">${description}</div></div><span class="kpi-icon ${color}">${icon(ico)}</span></article>`,
      )
      .join("");
  }
  function renderReportDetails() {
    renderMonthlyAccumulation();
    const input = $("report-date");
    if (!input) return;
    const day = selectedReportDate();
    if (input.value !== day) input.value = day;
    const daily = reportDayOrders();
    const total = daily.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const paid = daily.reduce((sum, o) => sum + paidAmount(o), 0);
    const unpaid = daily.reduce((sum, o) => sum + orderDebt(o), 0);
    const quantity = daily.reduce(
      (sum, o) =>
        sum + (o.items || []).reduce((n, it) => n + Number(it.qty || 0), 0),
      0,
    );
    const cash = daily
      .filter((o) => o.paymentMethod === "cash")
      .reduce((sum, o) => sum + Number(o.paidAtOrder || 0), 0);
    const transfer = daily
      .filter((o) => o.paymentMethod === "transfer")
      .reduce((sum, o) => sum + Number(o.paidAtOrder || 0), 0);
    const blocks = [
      ["Օրվա պատվերների արժեքը", money(total)],
      ["Այդ պատվերներից ստացված գումար", money(paid)],
      ["Այդ պատվերների մնացած պարտքը", money(unpaid)],
      ["Վաճառված միավորներ", num(quantity)],
      ["Կանխիկ՝ պատվերի պահին", money(cash)],
      ["Փոխանցում՝ պատվերի պահին", money(transfer)],
    ];
    $("report-secondary").innerHTML = blocks
      .map(
        ([label, value]) =>
          `<div class="report-detail-card"><span>${esc(label)}</span><strong>${value}</strong></div>`,
      )
      .join("");
    $("report-orders").innerHTML = daily.length
      ? `<table class="data-table"><thead><tr><th>Պատվեր</th><th>Հաճախորդ</th><th>Ժամ</th><th>Գումար</th><th>Ստացված</th><th>Պարտք</th></tr></thead><tbody>${[...daily]
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .map(
            (o) =>
              `<tr><td class="cell-primary">${esc(o.id)}</td><td>${esc(clientBy(o.customerId)?.name || "Հաճախորդ")}</td><td>${esc(dateFormat(o.createdAt))}</td><td>${money(o.total)}</td><td>${money(paidAmount(o))}</td><td>${money(orderDebt(o))}</td></tr>`,
          )
          .join("")}</tbody></table>`
      : '<div class="report-empty">Ընտրված օրը պատվերներ չեն գրանցվել։</div>';
    const byProduct = new Map();
    for (const o of daily)
      for (const item of o.items || []) {
        const key = item.productId || item.name;
        const x = byProduct.get(key) || {
          name: item.name || "Ապրանք",
          qty: 0,
          total: 0,
          unit: item.unit || "հատ",
        };
        x.qty += Number(item.qty || 0);
        x.total += Number(item.qty || 0) * Number(item.unitPrice || 0);
        byProduct.set(key, x);
      }
    const products = [...byProduct.values()].sort((a, b) => b.total - a.total);
    $("report-products").innerHTML = products.length
      ? `<table class="data-table"><thead><tr><th>Ապրանք</th><th>Քանակ</th><th>Արժեք՝ մինչև զեղչը</th></tr></thead><tbody>${products.map((p) => `<tr><td class="cell-primary">${esc(p.name)}</td><td>${num(p.qty)} ${esc(p.unit)}</td><td>${money(p.total)}</td></tr>`).join("")}</tbody></table>`
      : '<div class="report-empty">Այս օրվա համար վաճառված ապրանքներ չկան։</div>';
  }
  $("report-date")?.addEventListener("change", (event) => {
    ui.reportDate = event.target.value;
    renderKpis();
    renderReportDetails();
  });
  $("report-today")?.addEventListener("click", () => {
    ui.reportDate = localDayKey(new Date());
    renderKpis();
    renderReportDetails();
  });
  $("report-month")?.addEventListener("change", (event) => {
    ui.reportMonth = event.target.value;
    renderMonthlyAccumulation();
  });
  $("report-this-month")?.addEventListener("click", () => {
    ui.reportMonth = localMonthKey(new Date());
    renderMonthlyAccumulation();
  });
  $("report-admin-select")?.addEventListener("change", (event) => {
    ui.reportAdminId = event.target.value || "all";
    renderMonthlyAccumulation();
  });
  function renderClientsQuick() {
    const q = normalizeQuery(ui.clientQuery);
    const filtered = state.customers.filter((c) =>
      normalizeQuery(c.name + " " + c.phone + " " + c.kind).includes(q),
    );
    $("client-choices").innerHTML = filtered.length
      ? filtered
          .map((c) => {
            const selected = state.activeCustomerId === c.id;
            return `<button type="button" class="client-choice ${selected ? "active" : ""}" data-action="select-client" data-id="${esc(c.id)}" aria-pressed="${selected}"><span class="client-avatar">${esc(initials(c.name))}</span><span class="client-choice-info"><strong title="${esc(c.name)}">${esc(c.name)}</strong><small>${esc(c.kind)} · ${clientDebt(c.id) ? "Պարտք " + money(clientDebt(c.id)) : "Պարտք չկա"}</small></span>${selected ? `<span class="choice-check">${icon("check")}</span>` : ""}</button>`;
          })
          .join("")
      : `<div class="empty-mini">Հաճախորդ չի գտնվել։ Փորձեք այլ անուն կամ ավելացրեք նոր հաճախորդ։</div>`;
  }
  function renderCategories() {
    const cats = ["all", ...new Set(state.products.map((p) => p.category))];
    if (!cats.includes(ui.category)) ui.category = "all";
    $("category-chips").innerHTML = cats
      .map(
        (cat) =>
          `<button class="category-chip ${ui.category === cat ? "active" : ""}" type="button" data-action="select-category" data-category="${esc(cat)}" aria-pressed="${ui.category === cat}">${cat === "all" ? "Բոլորը" : esc(cat)}</button>`,
      )
      .join("");
  }
  function renderProducts() {
    const q = normalizeQuery(ui.productQuery);
    const products = state.products.filter(
      (p) =>
        (ui.category === "all" || p.category === ui.category) &&
        (!ui.stockOnly || p.stock > 0) &&
        normalizeQuery(p.name + " " + p.sku + " " + p.category).includes(q),
    );
    $("product-count").textContent = `${products.length} ապրանք`;
    $("stock-filter-label").textContent = ui.stockOnly
      ? "Միայն առկաները"
      : "Բոլոր մնացորդները";
    $("stock-filter-button").classList.toggle("active", ui.stockOnly);
    $("product-grid").innerHTML = products.length
      ? products
          .map((p) => {
            const kind = stockKind(p);
            const badge =
              kind === "out"
                ? "Սպառված"
                : kind === "low"
                  ? "Քիչ մնացորդ"
                  : "Առկա է";
            const inCart =
              getDraft().items.find((item) => item.productId === p.id)?.qty || 0;
            return `<article class="product-card ${inCart ? "product-in-cart" : ""}"><button type="button" class="product-visual" data-action="product-details" data-id="${esc(p.id)}" aria-label="Դիտել ${esc(p.name)} ապրանքի մանրամասները">${imageTag(p)}<span class="product-stock-badge ${kind}">${badge}: ${num(p.stock)}</span></button><div class="product-card-body"><div class="product-category">${esc(p.category)}</div><h3 class="product-name">${esc(p.name)}</h3><div class="product-meta">Կոդ՝ ${esc(p.sku)} · ${num(p.stock)} ${esc(p.unit)}</div><div class="product-price-row"><span class="product-price">${money(p.price)} <small>/ ${esc(p.unit)}</small></span></div><div class="product-quantity-label">Պատվերի քանակ <span>${esc(p.unit)}</span></div><div class="product-quantity-controls"><button type="button" data-action="product-qty-decrease" data-id="${esc(p.id)}" aria-label="Պակասեցնել ${esc(p.name)} ապրանքի քանակը" ${inCart <= 0 ? "disabled" : ""}>${icon("minus", 17)}</button><input type="number" inputmode="numeric" min="0" max="${Math.max(0, p.stock)}" step="1" value="${inCart}" data-product-qty="${esc(p.id)}" aria-label="Պատվերի քանակ՝ ${esc(p.name)}" ${p.stock <= 0 && !inCart ? "disabled" : ""}><button type="button" data-action="product-qty-increase" data-id="${esc(p.id)}" aria-label="Ավելացնել ${esc(p.name)} ապրանքի քանակը" ${inCart >= p.stock ? "disabled" : ""}>${icon("plus", 17)}</button></div><div class="product-line-summary"><span>${inCart ? "Զամբյուղում" : "Դեռ ընտրված չէ"}</span><strong>${money(inCart * p.price)}</strong></div><button class="product-details-link" type="button" data-action="product-details" data-id="${esc(p.id)}">${icon("eye", 15)} Մանրամասներ</button></div></article>`;
          })
          .join("")
      : `<div class="empty-results">${icon("search")}<strong>Ապրանքներ չեն գտնվել</strong><p>Փոխեք որոնումը կամ կատեգորիան՝ այլ ապրանքներ տեսնելու համար։</p></div>`;
  }
  function renderCart() {
    const cid = state.activeCustomerId,
      c = clientBy(cid);
    const heading = `<div class="order-heading"><div class="order-heading-title"><span class="order-heading-icon">${icon("shopping-cart")}</span><div><h2>${c ? "Ընթացիկ պատվեր" : "Նոր պատվեր"}</h2><p>Քայլ 03 · Պատվերի հաստատում</p></div></div>${c && getDraft(cid).items.length ? `<button class="order-clear" title="Մաքրել ընթացիկ պատվերը" type="button" data-action="clear-cart">${icon("trash")}</button>` : ""}</div>`;
    if (!c) {
      $("order-panel-content").innerHTML =
        heading +
        `<div class="no-client"><div class="empty-cart-art">${icon("user-plus")}</div><h3>Սկզբում ընտրեք հաճախորդին՝ պատվեր գրանցելու համար</h3><p>Հաճախորդին ընտրելուց հետո կարող եք ապրանքներն անմիջապես ավելացնել նրա պատվերին։</p><button class="button button-outline-orange" type="button" data-action="focus-clients">${icon("users")} Ընտրել հաճախորդին</button></div>`;
      return;
    }
    const draft = getDraft(cid),
      d = draftDetails(draft),
      debt = clientDebt(cid);
    const recentOrders = customerOrders(c.id).slice(0, 2);
    const recentHtml = recentOrders.length
      ? `<div class="cart-customer-history"><span>Վերջին պատվերները</span>${recentOrders.map((o) => `<button type="button" data-action="show-invoice" data-id="${esc(o.id)}"><span>${esc(o.id)}</span><strong>${money(o.total)}</strong>${icon("arrow-right", 12)}</button>`).join("")}</div>`
      : "";
    const person = `<div class="cart-customer"><div class="cart-customer-label"><span>ԱԿՏԻՎ ՀԱՃԱԽՈՐԴ</span><button type="button" data-action="focus-clients">Փոխել ${icon("arrow-right", 12)}</button></div><div class="cart-person-row"><span class="cart-person-icon">${esc(initials(c.name))}</span><div class="cart-person-info"><strong>${esc(c.name)}</strong><small>${esc(c.phone || "Հեռախոս նշված չէ")} · ${customerOrders(c.id).length} նախկին պատվեր</small></div></div><div class="customer-old-debt ${debt === 0 ? "customer-no-debt" : ""}"><span>${debt ? "Նախկին չմարված պարտք" : "Նախկին պարտք չկա"}</span><strong>${money(debt)}</strong></div>${recentHtml}</div>`;
    const items = d.items.length
      ? d.items
          .map(
            (item) =>
              `<div class="cart-item">${imageTag(item.product, "cart-item-img")}<div class="cart-item-main"><span class="cart-item-name">${esc(item.product.name)}</span><span class="cart-item-unit">${money(item.product.price)} / ${esc(item.product.unit)} · մնացորդ՝ ${num(item.product.stock)}</span><div class="cart-item-bottom"><div class="quantity-control"><button type="button" data-action="item-decrease" data-id="${esc(item.productId)}" aria-label="Պակասեցնել">${icon("minus")}</button><input type="number" min="1" max="${item.product.stock}" data-cart-qty="${esc(item.productId)}" value="${item.qty}" aria-label="Քանակ՝ ${esc(item.product.name)}"><button type="button" data-action="item-increase" data-id="${esc(item.productId)}" aria-label="Ավելացնել քանակը">${icon("plus")}</button></div><strong class="cart-item-price" data-cart-line-total="${esc(item.productId)}">${money(item.product.price * item.qty)}</strong></div></div><button class="cart-item-remove" type="button" data-action="item-remove" data-id="${esc(item.productId)}" title="Հեռացնել">${icon("x")}</button></div>`,
          )
          .join("")
      : `<div class="cart-empty">${icon("package")}<h3>Զամբյուղը դեռ դատարկ է</h3><p>Ավելացրեք ապրանքները ձախ կողմի կատալոգից։</p></div>`;
    const bottom = `<div class="cart-bottom"><div class="cart-discount-row"><span class="cart-field-label" style="margin:0">${icon("badge-percent", 17)} Անհատական զեղչ</span><div class="percent-field"><input id="cart-discount" type="number" min="0" max="100" step="1" value="${d.discountPct}" aria-label="Զեղչի տոկոս"><span>%</span></div></div><div class="summary-line"><span>Ենթագումար</span><strong id="cart-subtotal">${money(d.subtotal)}</strong></div><div class="summary-line"><span id="cart-discount-label">Զեղչ (${num(d.discountPct)}%)</span><strong id="cart-discount-amount">− ${money(d.discountAmount)}</strong></div><div class="cart-total-line"><span>Ընդհանուր</span><strong id="cart-total">${money(d.total)}</strong></div><div class="payment-section"><div class="cart-field-label">Վճարման եղանակ</div><div class="payment-methods"><button type="button" class="payment-method ${draft.paymentMethod !== "transfer" ? "selected" : ""}" data-action="payment-method" data-method="cash" aria-pressed="${draft.paymentMethod !== "transfer"}">${icon("wallet")} Կանխիկ</button><button type="button" class="payment-method ${draft.paymentMethod === "transfer" ? "selected" : ""}" data-action="payment-method" data-method="transfer" aria-pressed="${draft.paymentMethod === "transfer"}">${icon("credit-card")} Փոխանցում</button></div></div><textarea class="order-note" id="cart-note" rows="2" placeholder="Պատվերի նշում (ըստ ցանկության)…" aria-label="Պատվերի նշում">${esc(draft.note || "")}</textarea><button class="button button-primary order-submit" type="button" data-action="confirm-order" ${!d.items.length ? "disabled" : ""}>${icon("check-circle")} Հաստատել և գրանցել պատվերը</button><p class="order-hint">Մնացորդները նվազում են միայն պատվերը հաստատելուց հետո</p></div>`;
    $("order-panel-content").innerHTML =
      heading +
      person +
      `<div class="cart-items-wrap"><div class="cart-section-heading"><span>Ընտրված ապրանքներ</span><span>${d.items.length} տեսակ</span></div>${items}</div>` +
      bottom;
  }
  function renderMobileShortcut() {
    const visible = ui.view === "pos" && !!clientBy(state.activeCustomerId);
    $("mobile-order-shortcut").classList.toggle("hidden", !visible);
    $("mobile-order-count").textContent = getDraft().items.length;
  }

  function renderOrders() {
    const q = normalizeQuery(ui.ordersQuery);
    const orders = [...state.orders]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .filter((o) => {
        const c = clientBy(o.customerId);
        return (
          normalizeQuery(o.id + " " + (c?.name || "")).includes(q) &&
          (ui.ordersFilter === "all" || paymentState(o) === ui.ordersFilter)
        );
      });
    $("orders-list").innerHTML = orders.length
      ? `<table class="data-table"><thead><tr><th>Պատվերի համար</th><th>Հաճախորդ</th><th>Ամսաթիվ</th><th>Գումար</th><th>Պարտք</th><th>Կարգավիճակ</th><th>Գործողություն</th></tr></thead><tbody>${orders
          .map((o) => {
            const c = clientBy(o.customerId);
            return `<tr><td class="cell-primary">${esc(o.id)}<span class="cell-sub">${o.items.length} ապրանքային տող</span></td><td><div class="table-person"><span class="table-avatar">${esc(initials(c?.name))}</span><div><strong class="cell-primary">${esc(c?.name || "Ջնջված հաճախորդ")}</strong><span class="cell-sub">${esc(c?.phone || "")}</span></div></div></td><td>${dateFormat(o.createdAt)}</td><td class="cell-primary">${money(o.total)}</td><td class="cell-primary">${money(orderDebt(o))}</td><td>${paymentBadge(o)}</td><td><div class="table-actions"><button class="button button-secondary table-button" data-action="show-invoice" data-id="${esc(o.id)}" type="button">${icon("eye")} Կտրոն</button></div></td></tr>`;
          })
          .join("")}</tbody></table>`
      : tableEmpty(
          "receipt",
          "Պատվերներ չեն գտնվել",
          "Փոխեք որոնման պայմանները կամ գրանցեք նոր պատվեր։",
        );
  }
  function renderCustomers() {
    const q = normalizeQuery(ui.customersQuery);
    const customers = state.customers.filter((c) =>
      normalizeQuery(c.name + " " + c.phone + " " + c.kind).includes(q),
    );
    $("customers-list").innerHTML = customers.length
      ? `<table class="data-table"><thead><tr><th>Հաճախորդ</th><th>Ավելացվել / փոփոխվել</th><th>Տեսակ</th><th>Հեռախոս</th><th>Պատվերներ</th><th>Ընդհանուր գնումներ</th><th>Պարտք</th><th>Գործողություն</th></tr></thead><tbody>${customers.map((c) => `<tr><td><div class="table-person"><span class="table-avatar">${esc(initials(c.name))}</span><div><strong class="cell-primary">${esc(c.name)}</strong><span class="cell-sub">${esc(c.address || "Հասցե նշված չէ")}</span></div></div></td><td><small>${esc(recordDate(c.updatedAt || c.createdAt))}</small></td><td>${esc(c.kind)}</td><td>${esc(c.phone || "—")}</td><td class="cell-primary">${customerOrders(c.id).length}</td><td>${money(clientSpent(c.id))}</td><td>${clientDebt(c.id) > 0 ? `<span class="status-pill bad">${money(clientDebt(c.id))}</span>` : `<span class="status-pill ok">Պարտք չկա</span>`}</td><td><div class="table-actions"><button class="button button-secondary table-button" data-action="open-customer-page" data-id="${esc(c.id)}" type="button">${icon("eye")} Բացել էջը</button><button class="button button-outline-orange table-button" data-action="select-client" data-id="${esc(c.id)}" type="button">${icon("plus")} Պատվեր</button><button class="button button-delete-product table-button" data-action="delete-customer" data-id="${esc(c.id)}" type="button">${icon("trash")} Ջնջել</button></div></td></tr>`).join("")}</tbody></table>`
      : tableEmpty(
          "users",
          "Հաճախորդ չի գտնվել",
          "Ավելացրեք նոր հաճախորդ կամ փոխեք որոնումը։",
        );
  }
  function renderDebts() {
    const clients = state.customers.filter((c) => clientDebt(c.id) > 0);
    $("debt-summary").innerHTML =
      `<div><h2>Ընդհանուր չմարված պարտք</h2><strong>${money(totalDebt())}</strong></div><div class="debt-summary-note">${clients.length} պարտք ունեցող հաճախորդ<br>Պարտքը գրանցվում է միայն այս բաժնից</div>`;
    const q = normalizeQuery(ui.debtsQuery);
    const filtered = state.customers
      .filter((c) => normalizeQuery(c.name + " " + c.phone).includes(q))
      .sort((a, b) => clientDebt(b.id) - clientDebt(a.id));
    $("debts-list").innerHTML = filtered.length
      ? `<table class="data-table"><thead><tr><th>Հաճախորդ</th><th>Հեռախոս</th><th>Չմարված պատվերներ</th><th>Ընդհանուր պարտք</th><th>Գործողություններ</th></tr></thead><tbody>${filtered.map((c) => `<tr><td><div class="table-person"><span class="table-avatar">${esc(initials(c.name))}</span><div><strong class="cell-primary">${esc(c.name)}</strong><span class="cell-sub">${esc(c.kind)}</span></div></div></td><td>${esc(c.phone || "—")}</td><td>${customerOrders(c.id).filter((o) => orderDebt(o) > 0).length}</td><td><span class="status-pill bad">${money(clientDebt(c.id))}</span></td><td><div class="table-actions"><button class="button button-outline-orange table-button" data-action="create-debt" data-id="${esc(c.id)}" type="button">${icon("plus")} Պարտք ձևակերպել</button>${clientDebt(c.id) > 0 ? `<button class="button button-primary table-button" data-action="pay-customer" data-id="${esc(c.id)}" type="button">${icon("wallet")} Մարում</button>` : ""}<button class="button button-secondary table-button" data-action="open-customer-page" data-id="${esc(c.id)}" type="button">${icon("eye")} Էջ</button></div></td></tr>`).join("")}</tbody></table>`
      : tableEmpty(
          "check-circle",
          "Չմարված պարտքեր չեն գտնվել",
          "Ավելացրեք հաճախորդ և ձևակերպեք պարտք։",
        );
  }
  function renderStock() {
    const q = normalizeQuery(ui.inventoryQuery);
    const products = state.products
      .filter(
        (p) =>
          normalizeQuery(p.name + " " + p.sku + " " + p.category).includes(q) &&
          (ui.inventoryFilter === "all" || stockKind(p) === ui.inventoryFilter),
      )
      .sort((a, b) => a.stock - b.stock);
    $("stock-list").innerHTML = products.length
      ? `<table class="data-table"><thead><tr><th>Ապրանք</th><th>Գրանցման / փոփոխման ամսաթիվ</th><th>Կատեգորիա</th><th>Գին</th><th>Մնացորդ</th><th>Վիճակ</th><th>Գործողություններ</th></tr></thead><tbody>${products.map((p) => `<tr><td><div class="table-person">${imageTag(p, "table-product-img")}<div><strong class="cell-primary">${esc(p.name)}</strong><span class="cell-sub">${esc(p.sku)}</span></div></div></td><td><small>${esc(recordDate(p.updatedAt || p.createdAt))}</small></td><td>${esc(p.category)}</td><td class="cell-primary">${money(p.price)}</td><td class="cell-primary">${num(p.stock)} ${esc(p.unit)}</td><td>${stockBadge(p)}</td><td><div class="table-actions"><button class="button button-outline-orange table-button" data-action="restock" data-id="${esc(p.id)}" type="button">${icon("plus")} Համալրել</button><button class="button button-secondary table-button" data-action="edit-product" data-id="${esc(p.id)}" type="button">${icon("edit")} Խմբագրել</button><button class="button button-delete-product table-button" data-action="delete-product" data-id="${esc(p.id)}" type="button">${icon("trash")} Ջնջել</button></div></td></tr>`).join("")}</tbody></table>`
      : tableEmpty(
          "boxes",
          "Ապրանքներ չեն գտնվել",
          "Ավելացրեք ապրանք կամ փոխեք պահեստի ֆիլտրը։",
        );
  }
  function tableEmpty(ico, title, description) {
    return `<div class="table-empty">${icon(ico)}<strong>${title}</strong><p>${description}</p></div>`;
  }

  function selectClient(id) {
    const c = clientBy(id);
    if (!c) return toast("Հաճախորդը չի գտնվել։", "error");
    if (
      saveChanges(() => {
        state.activeCustomerId = id;
        ensureDraft(id);
      })
    ) {
      ui.view = "pos";
      ui.posStage = "shop";
      renderAll();
      closeModal();
      closeMenu();
      toast(`${c.name} — ընտրվել է որպես ակտիվ հաճախորդ։`);
    }
  }
  function requestClient() {
    openClientPicker();
    toast("Սկզբում ընտրեք հաճախորդին։", "info");
  }
  function addItem(productId, qty = 1) {
    if (!clientBy(state.activeCustomerId)) return requestClient();
    const product = productBy(productId);
    if (!product) return toast("Ապրանքը չի գտնվել։", "error");
    const amount = Math.floor(Number(qty));
    if (!Number.isFinite(amount) || amount < 1)
      return toast("Նշեք ճիշտ քանակ։", "error");
    const draft = getDraft(),
      existing = draft.items.find((x) => x.productId === productId);
    if ((existing?.qty || 0) + amount > product.stock)
      return toast(
        `Պահեստում կա միայն ${num(product.stock)} ${product.unit}։`,
        "error",
      );
    const ok = saveChanges(() => {
      const d = ensureDraft();
      const row = d.items.find((x) => x.productId === productId);
      if (row) row.qty += amount;
      else d.items.push({ productId, qty: amount });
    });
    if (ok) {
      closeModal();
      toast("Ապրանքն ավելացվեց ակտիվ հաճախորդի պատվերին։");
    }
  }
  function setProductCardQty(productId, requestedQty) {
    if (!clientBy(state.activeCustomerId)) return requestClient();
    const product = productBy(productId);
    if (!product) return;
    const qty = Number(requestedQty);
    if (!Number.isInteger(qty) || qty < 0) {
      toast("Մուտքագրեք ոչ բացասական ամբողջ քանակ։", "error");
      renderProducts();
      return;
    }
    if (qty > product.stock) {
      toast(`Պահեստում կա միայն ${num(product.stock)} ${product.unit}։`, "error");
      renderProducts();
      return;
    }
    const current =
      getDraft().items.find((item) => item.productId === productId)?.qty || 0;
    if (qty === current) {
      renderProducts();
      return;
    }
    saveChanges(() => {
      const draft = ensureDraft();
      const existing = draft.items.find((item) => item.productId === productId);
      if (qty === 0)
        draft.items = draft.items.filter(
          (item) => item.productId !== productId,
        );
      else if (existing) existing.qty = qty;
      else draft.items.push({ productId, qty });
    });
  }

  function changeItemQty(productId, newQty) {
    const product = productBy(productId),
      draft = getDraft();
    if (!product || !draft.items.some((x) => x.productId === productId)) return;
    const qty = Math.floor(Number(newQty));
    if (!Number.isFinite(qty)) return toast("Մուտքագրեք ճիշտ քանակ։", "error");
    if (qty <= 0) {
      saveChanges(() => {
        ensureDraft().items = ensureDraft().items.filter(
          (x) => x.productId !== productId,
        );
      });
      return;
    }
    if (qty > product.stock) {
      toast(
        `Պահեստում կա միայն ${num(product.stock)} ${product.unit}։`,
        "error",
      );
      renderCart();
      return;
    }
    saveChanges(() => {
      ensureDraft().items.find((x) => x.productId === productId).qty = qty;
    });
  }
  function clearCart() {
    if (!state.activeCustomerId) return;
    saveChanges(() => {
      state.drafts[state.activeCustomerId] = {
        items: [],
        discount: clientBy(state.activeCustomerId)?.discount || 0,
        mode: "paid",
        paid: 0,
        paymentMethod: "cash",
        note: "",
      };
    }, "Ընթացիկ զամբյուղը մաքրվեց։");
  }
  function confirmOrder() {
    const c = clientBy(state.activeCustomerId);
    if (!c) return requestClient();
    const draft = getDraft(),
      d = draftDetails(draft);
    if (!d.items.length)
      return toast("Պատվերի համար ավելացրեք առնվազն մեկ ապրանք։", "error");
    for (const row of d.items) {
      if (
        row.qty < 1 ||
        !Number.isInteger(row.qty) ||
        row.qty > row.product.stock
      )
        return toast(
          `${row.product.name} ապրանքի մնացորդը բավարար չէ։`,
          "error",
        );
    }
    const orderId = `BM-${String(Date.now()).slice(-9)}`;
    const order = {
      id: orderId,
      customerId: c.id,
      customerName: c.name,
      customerPhone: c.phone,
      items: d.items.map((x) => ({
        productId: x.productId,
        name: x.product.name,
        sku: x.product.sku,
        qty: x.qty,
        unit: x.product.unit,
        unitPrice: x.product.price,
        deliveryStatus: "road",
      })),
      subtotal: d.subtotal,
      discountPct: d.discountPct,
      discountAmount: d.discountAmount,
      total: d.total,
      paidAtOrder: d.paid,
      payments: [],
      paymentMode: "paid",
      paymentMethod: draft.paymentMethod === "transfer" ? "transfer" : "cash",
      createdAt: new Date().toISOString(),
      note: String(draft.note || "").slice(0, 500),
    };
    const ok = saveChanges(() => {
      state.orders.push(order);
      for (const row of d.items) {
        const p = productBy(row.productId);
        p.stock -= row.qty;
        state.stockMovements.push({
          id: makeId("move"),
          productId: p.id,
          amount: -row.qty,
          reason: `Պատվեր ${orderId}`,
          date: order.createdAt,
        });
      }
      state.drafts[c.id] = {
        items: [],
        discount: c.discount || 0,
        mode: "paid",
        paid: 0,
        paymentMethod: "cash",
        note: "",
      };
    });
    if (ok) {
      toast(`Պատվերը գրանցված է՝ ${orderId}։`);
      openInvoice(orderId);
      void notifyViber("order", {
        orderId,
        customer: c.name,
        phone: c.phone,
        total: d.total,
        paid: d.paid,
        paymentMethod: methodLabel(order.paymentMethod),
        debt: d.debt,
        items: order.items.map((x) => ({
          name: x.name,
          qty: x.qty,
          unit: x.unit,
        })),
      });
    }
  }

  function openModal({
    title,
    subtitle = "",
    ico = "info",
    body = "",
    footer = "",
    wide = false,
    medium = false,
    printable = false,
  }) {
    previousFocus = document.activeElement;
    $("modal-root").innerHTML =
      `<div class="modal-backdrop"><section class="modal-dialog ${wide ? "modal-wide" : medium ? "modal-medium" : ""} ${printable ? "printable-invoice" : ""}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header class="modal-header"><div class="modal-title-side"><span class="modal-heading-icon">${icon(ico)}</span><div><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div></div><button class="modal-close" type="button" data-action="close-modal" aria-label="Փակել">${icon("x")}</button></header><div class="modal-body">${body}</div>${footer ? `<footer class="modal-footer">${footer}</footer>` : ""}</section></div>`;
    document.body.style.overflow = "hidden";
    const first = $("modal-root").querySelector(
      'input:not([type="file"]),button.modal-close',
    );
    first?.focus({ preventScroll: true });
  }
  function closeModal() {
    $("modal-root").innerHTML = "";
    document.body.style.overflow = "";
    ui.modalKind = null;
    ui.modalProductId = null;
    ui.modalQty = 1;
    ui.productImage = null;
    if (previousFocus && document.contains(previousFocus))
      previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }
  function closeMenu() {
    $("sidebar").classList.remove("is-open");
    $("sidebar-shade").classList.remove("is-open");
  }
  function toggleMenu() {
    const open = $("sidebar").classList.toggle("is-open");
    $("sidebar-shade").classList.toggle("is-open", open);
  }
  const cancelBtn = `<button type="button" class="button button-secondary" data-action="close-modal">Փակել</button>`;

  function openProductDetails(id) {
    const p = productBy(id);
    if (!p) return toast("Ապրանքը չի գտնվել։", "error");
    ui.modalKind = "details";
    ui.modalProductId = id;
    ui.modalQty = p.stock > 0 ? 1 : 0;
    const specs = Object.entries(p.specs || {})
      .map(
        ([k, v]) =>
          `<div class="details-spec"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`,
      )
      .join("");
    const body = `<div class="product-details-layout"><div>${imageTag(p, "details-art", false)}<div class="modal-note">${icon("info", 16)} Ապրանքի գինը և պահեստի քանակը կարող են փոփոխվել։ Պատվերի հաստատման պահին գումարները կպահպանվեն կտրոնի մեջ։</div></div><div><div class="details-tags"><span class="details-category">${esc(p.category)}</span>${stockBadge(p)}</div><h3 class="details-name">${esc(p.name)}</h3><p class="details-description">${esc(p.description || "Ապրանքի նկարագրությունը դեռ ավելացված չէ։")}</p><div class="details-price">${money(p.price)} <small>/ ${esc(p.unit)}</small></div><div class="details-specs"><div class="details-spec"><span>Պահեստում</span><strong>${num(p.stock)} ${esc(p.unit)}</strong></div><div class="details-spec"><span>Ապրանքի կոդ</span><strong>${esc(p.sku || "—")}</strong></div>${specs}</div><div class="details-buybar"><div><label for="detail-qty">Պատվերի քանակ</label><div class="detail-counter"><div class="quantity-control"><button type="button" data-action="detail-decrease" aria-label="Պակասեցնել">${icon("minus")}</button><input id="detail-qty" type="number" min="1" max="${p.stock}" value="${ui.modalQty}" ${p.stock <= 0 ? "disabled" : ""}><button type="button" data-action="detail-increase" aria-label="Ավելացնել">${icon("plus")}</button></div></div></div><strong class="details-subtotal" id="detail-subtotal">${money(p.price * ui.modalQty)}</strong></div></div></div>`;
    const footer = `<span class="footer-helper">Ընթացիկ մնացորդ՝ ${num(p.stock)} ${esc(p.unit)}</span>${cancelBtn}<button class="button button-primary" data-action="detail-add" type="button" ${p.stock <= 0 ? "disabled" : ""}>${icon("shopping-cart")} Ավելացնել հաճախորդի պատվերին</button>`;
    openModal({
      title: "Ապրանքի մանրամասներ",
      subtitle: "Տեխնիկական տվյալներ, գին և առկա մնացորդ",
      ico: "package",
      body,
      footer,
      wide: true,
    });
    ui.modalKind = "details";
    ui.modalProductId = id;
  }
  function updateDetailQty(value) {
    const p = productBy(ui.modalProductId);
    if (!p || p.stock <= 0) return;
    ui.modalQty = clamp(Math.floor(Number(value) || 1), 1, p.stock);
    if ($("detail-qty")) $("detail-qty").value = ui.modalQty;
    if ($("detail-subtotal"))
      $("detail-subtotal").textContent = money(ui.modalQty * p.price);
  }

  function openProductForm(id = null) {
    if (!requireMasterAdmin("Ապրանք ավելացնելն ու խմբագրելը")) return;
    const p = id ? productBy(id) : null;
    if (id && !p) return toast("Ապրանքը չի գտնվել։", "error");
    ui.modalKind = "product-form";
    ui.modalProductId = id;
    ui.productImage = p?.image || "assets/products/placeholder.svg";
    const categoryOptions = [
      ...new Set([...CATEGORIES, ...state.products.map((x) => x.category)]),
    ];
    const opts = (items, selected) =>
      items
        .map(
          (x) =>
            `<option value="${esc(x)}" ${x === selected ? "selected" : ""}>${esc(x)}</option>`,
        )
        .join("");
    const specsText = Object.entries(p?.specs || {})
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n");
    const body = `<form id="product-form"><div class="product-form-layout"><div><div class="image-uploader"> <img id="product-photo-preview" src="${esc(safeImg(ui.productImage))}" alt="Ապրանքի նկարի նախադիտում" onerror="this.onerror=null;this.src='assets/products/placeholder.svg'"><button class="button button-secondary" type="button" data-action="upload-product-image">${icon("image")} Ընտրել լուսանկար</button><input id="product-image-file" type="file" accept="image/jpeg,image/png,image/webp" hidden><p>JPG, PNG կամ WebP · Առավելագույնը 5 ՄԲ<br>Լուսանկարը կսեղմվի՝ տեղային պահպանման համար։</p></div><div class="upload-visual-note">${icon("shield-check")} Տվյալները պահվում են միայն ձեր բրաուզերում։</div></div><div class="form-grid"><div class="form-section-label">ԱՊՐԱՆՔԻ ՀԻՄՆԱԿԱՆ ՏՎՅԱԼՆԵՐ</div><div class="form-field full"><label for="prod-name">Ապրանքի անվանում <span class="required">*</span></label><input id="prod-name" name="name" maxlength="90" value="${esc(p?.name || "")}" placeholder="Օր.՝ Ցեմենտ M500 · 50 կգ" required></div><div class="form-field"><label for="prod-cat">Կատեգորիա <span class="required">*</span></label><select id="prod-cat" name="category" required>${opts(categoryOptions, p?.category || CATEGORIES[0])}</select></div><div class="form-field"><label for="prod-sku">Ապրանքի կոդ</label><input id="prod-sku" name="sku" maxlength="30" value="${esc(p?.sku || "")}" placeholder="BM-100"></div><div class="form-field"><label for="prod-price">Վաճառքի գին (֏) <span class="required">*</span></label><input id="prod-price" name="price" type="number" step="1" min="0" value="${p?.price ?? ""}" required placeholder="3500"></div><div class="form-field"><label for="prod-unit">Չափման միավոր</label><select id="prod-unit" name="unit">${opts(UNITS, p?.unit || "հատ")}</select></div><div class="form-field"><label for="prod-stock">Պահեստում առկա</label><input id="prod-stock" name="stock" type="number" min="0" step="1" value="${p?.stock ?? 0}" required></div><div class="form-field"><label for="prod-minstock">Վերջացողի շեմ</label><input id="prod-minstock" name="minStock" type="number" min="0" step="1" value="${p?.minStock ?? 5}" required></div><div class="form-section-label">ՆԿԱՐԱԳՐՈՒԹՅՈՒՆ ԵՎ ԲՆՈՒԹԱԳՐԵՐ</div><div class="form-field full"><label for="prod-description">Ապրանքի նկարագրություն</label><textarea id="prod-description" name="description" rows="2" maxlength="600" placeholder="Որտեղ և ինչպես է օգտագործվում…">${esc(p?.description || "")}</textarea></div><div class="form-field full"><label for="prod-specs">Տեխնիկական տվյալներ</label><textarea id="prod-specs" name="specs" rows="3" placeholder="Քաշ: 50 կգ&#10;Չափս: 1200 × 2500 մմ">${esc(specsText)}</textarea><small>Ամեն տողում՝ բնութագրի անունը, երկկետ, արժեքը։</small></div></div></div></form>`;
    const footer = `<span class="footer-helper">* Պարտադիր դաշտեր</span>${cancelBtn}<button class="button button-primary" type="submit" form="product-form">${icon("save")} ${p ? "Պահպանել փոփոխությունները" : "Ավելացնել ապրանքը"}</button>`;
    openModal({
      title: p ? "Խմբագրել ապրանքը" : "Ավելացնել նոր ապրանք",
      subtitle: "Ապրանքի նկարը, գինը, բնութագրերը և պահեստի քանակը",
      ico: "package",
      body,
      footer,
      wide: true,
    });
    ui.modalKind = "product-form";
    ui.modalProductId = id;
    ui.productImage = p?.image || "assets/products/placeholder.svg";
  }
  function parseSpecs(text) {
    const specs = {};
    String(text || "")
      .split("\n")
      .slice(0, 18)
      .forEach((line) => {
        const i = line.indexOf(":");
        if (i > 0) {
          const k = line.slice(0, i).trim().slice(0, 60),
            v = line
              .slice(i + 1)
              .trim()
              .slice(0, 110);
          if (k && v) specs[k] = v;
        }
      });
    return specs;
  }
  function confirmDeleteProduct(id) {
    if (!requireMasterAdmin("Ապրանք ջնջելը")) return;
    const p = productBy(id);
    if (!p) return toast("Ապրանքը չի գտնվել։", "error");
    const body = `<div class="delete-product-confirm"><div class="delete-symbol">${icon("trash", 30)}</div><h3>Ջնջե՞լ այս ապրանքը</h3><div class="delete-product-card">${imageTag(p, "delete-product-image", false)}<div><strong>${esc(p.name)}</strong><p>Կոդ՝ ${esc(p.sku || "—")}</p><p>Մնացորդ՝ ${num(p.stock)} ${esc(p.unit)}</p></div></div><p class="delete-explanation">Ապրանքը կհեռացվի այս ադմինի կատալոգից և ընթացիկ զամբյուղներից։ Արդեն գրանցված պատվերների և պարտքերի պատմությունը կմնա անփոփոխ։</p></div>`;
    const footer = `<button class="button button-secondary" type="button" data-action="close-modal">Չեղարկել</button><button class="button button-danger" type="button" data-action="delete-product-confirm" data-id="${esc(id)}">${icon("trash")} Այո, ջնջել ապրանքը</button>`;
    openModal({
      title: "Ապրանքի ջնջում",
      subtitle: "Հաստատեք պահեստից հեռացումը",
      ico: "alert-triangle",
      body,
      footer,
      medium: true,
    });
  }
  function deleteProduct(id) {
    if (!requireMasterAdmin("Ապրանք ջնջելը")) return;
    const p = productBy(id);
    if (!p) return toast("Ապրանքը չի գտնվել։", "error");
    const name = p.name;
    const ok = saveChanges(() => {
      state.products = state.products.filter((item) => item.id !== id);
      Object.values(state.drafts || {}).forEach((draft) => {
        draft.items = (draft.items || []).filter(
          (item) => item.productId !== id,
        );
      });
    });
    if (ok) {
      closeModal();
      toast(`«${name}» ապրանքը ջնջվել է։`, "success");
    }
  }

  function confirmDeleteCustomer(id) {
    if (!requireMasterAdmin("Հաճախորդ ջնջելը")) return;
    const c = clientBy(id);
    if (!c) return toast("Հաճախորդը չի գտնվել։", "error");
    const debt = clientDebt(id);
    const body = `<div class="delete-product-confirm"><div class="delete-symbol">${icon("trash", 30)}</div><h3>Ջնջե՞լ այս հաճախորդին</h3><div class="delete-product-card"><span class="client-avatar">${esc(initials(c.name))}</span><div><strong>${esc(c.name)}</strong><p>${esc(c.phone || "Հեռախոս չկա")}</p><p>${debt > 0 ? "Պարտք՝ " + money(debt) : "Պարտք չկա"}</p></div></div><p class="delete-explanation">Հաճախորդը կհեռացվի բազայից և Google Sheets աղյուսակից։</p></div>`;
    const footer = `<button class="button button-secondary" type="button" data-action="close-modal">Չեղարկել</button><button class="button button-danger" type="button" data-action="delete-customer-confirm" data-id="${esc(id)}">${icon("trash")} Այո, ջնջել հաճախորդին</button>`;
    openModal({
      title: "Հաճախորդի ջնջում",
      subtitle: "Հաստատեք բազայից հեռացումը",
      ico: "alert-triangle",
      body,
      footer,
      medium: true,
    });
  }

  function deleteCustomer(id) {
    if (!requireMasterAdmin("Հաճախորդ ջնջելը")) return;
    const c = clientBy(id);
    if (!c) return toast("Հաճախորդը չի գտնվել։", "error");
    const name = c.name;
    const ok = saveChanges(() => {
      state.customers = state.customers.filter((item) => item.id !== id);
      if (state.activeCustomerId === id) state.activeCustomerId = null;
      if (state.drafts && state.drafts[id]) delete state.drafts[id];
    });
    if (ok) {
      closeModal();
      if (ui.profileCustomerId === id) {
        ui.profileCustomerId = null;
        ui.view = "customers";
        renderAll();
      }
      toast(`«${name}» հաճախորդը ջնջվել է։`, "success");
    }
  }

  function saveProduct(form) {
    if (!requireMasterAdmin("Ապրանք պահպանելը")) return;
    const fd = new FormData(form),
      name = String(fd.get("name") || "").trim(),
      price = Number(fd.get("price")),
      stock = Number(fd.get("stock")),
      minStock = Number(fd.get("minStock"));
    if (
      !name ||
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isInteger(price) ||
      !Number.isInteger(stock) ||
      stock < 0 ||
      !Number.isInteger(minStock) ||
      minStock < 0
    )
      return toast("Ստուգեք ապրանքի անվանումը, գինը և քանակները։", "error");
    const id = ui.modalProductId,
      old = id ? productBy(id) : null;
    const payload = {
      name: name.slice(0, 90),
      category: String(fd.get("category") || "Այլ"),
      sku:
        String(fd.get("sku") || "")
          .trim()
          .slice(0, 30) || `BM-${Date.now().toString().slice(-6)}`,
      price,
      unit: String(fd.get("unit") || "հատ"),
      stock,
      minStock,
      description: String(fd.get("description") || "")
        .trim()
        .slice(0, 600),
      specs: parseSpecs(fd.get("specs")),
      image: ui.productImage || "assets/products/placeholder.svg",
    };
    const ok = saveChanges(() => {
      if (old) {
        const diff = stock - old.stock;
        Object.assign(old, payload);
        if (diff !== 0)
          state.stockMovements.push({
            id: makeId("move"),
            productId: id,
            amount: diff,
            reason: "Խմբագրել է ապրանքը",
            date: new Date().toISOString(),
          });
      } else state.products.unshift({ ...payload, id: makeId("product") });
    });
    if (ok) {
      closeModal();
      toast(
        old
          ? "Ապրանքի փոփոխությունները պահպանվել են։"
          : "Նոր ապրանքը հաջողությամբ ավելացվել է։",
      );
      if (!old)
        void notifyViber("product", {
          product: payload.name,
          price: payload.price,
          stock: payload.stock,
          unit: payload.unit,
        });
    }
  }
  async function compressImage(file) {
    if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type))
      throw new Error("Ընտրեք JPG, PNG կամ WebP նկար։");
    if (file.size > 5 * 1024 * 1024)
      throw new Error("Նկարը չի կարող գերազանցել 5 ՄԲ։");
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Չհաջողվեց բացել նկարը։"));
        img.src = url;
      });
      const maxSide = 700,
        scale = Math.min(
          1,
          maxSide / Math.max(img.naturalWidth, img.naturalHeight),
        );
      const w = Math.max(1, Math.round(img.naturalWidth * scale)),
        h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Նկարը մշակել հնարավոր չէ։");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL("image/jpeg", 0.75);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function openCustomerForm(id = null) {
    if (!requireMasterAdmin("Հաճախորդ ավելացնելն ու խմբագրելը")) return;
    const c = id ? clientBy(id) : null;
    if (id && !c) return toast("Հաճախորդը չի գտնվել։", "error");
    const kinds = ["Ֆիզիկական անձ", "Վարպետ", "Կազմակերպություն"];
    const opts = kinds
      .map(
        (x) =>
          `<option value="${esc(x)}" ${x === (c?.kind || "Ֆիզիկական անձ") ? "selected" : ""}>${esc(x)}</option>`,
      )
      .join("");
    const body = `<form id="customer-form"><div class="form-grid"><div class="form-field full"><label for="cust-name">Անուն / Կազմակերպություն <span class="required">*</span></label><input id="cust-name" name="name" maxlength="100" placeholder="Օր.՝ Արմեն Սարգսյան" value="${esc(c?.name || "")}" required></div><div class="form-field"><label for="cust-kind">Հաճախորդի տեսակ</label><select id="cust-kind" name="kind">${opts}</select></div><div class="form-field"><label for="cust-phone">Հեռախոսահամար</label><input id="cust-phone" name="phone" type="tel" maxlength="30" value="${esc(c?.phone || "")}" placeholder="+374 XX XXX XXX"></div><div class="form-field full"><label for="cust-address">Հասցե</label><input id="cust-address" name="address" maxlength="160" value="${esc(c?.address || "")}" placeholder="Քաղաք, փողոց, տուն"></div><div class="form-field"><label for="cust-discount">Մշտական զեղչ (%)</label><input id="cust-discount" name="discount" min="0" max="100" step="1" type="number" value="${c?.discount ?? 0}"><small>Կկիրառվի նոր պատվեր ստեղծելիս։</small></div><div class="form-field full"><label for="cust-note">Նշումներ</label><textarea id="cust-note" name="note" rows="3" maxlength="500" placeholder="Լրացուցիչ տեղեկություն հաճախորդի մասին…">${esc(c?.note || "")}</textarea></div></div></form>`;
    const footer = `${cancelBtn}<button class="button button-primary" type="submit" form="customer-form">${icon("save")} ${c ? "Պահպանել փոփոխությունները" : "Ավելացնել հաճախորդին"}</button>`;
    openModal({
      title: c ? "Խմբագրել հաճախորդին" : "Նոր հաճախորդ",
      subtitle: "Գրանցեք հաճախորդի տվյալները՝ հետագա պատվերների համար",
      ico: "user-plus",
      body,
      footer,
      medium: true,
    });
    ui.modalKind = "customer-form";
    ui.modalProductId = id;
  }
  function saveCustomer(form) {
    if (!requireMasterAdmin("Հաճախորդ պահպանելը")) return;
    const fd = new FormData(form),
      name = String(fd.get("name") || "").trim(),
      discount = Number(fd.get("discount"));
    if (name.length < 2) return toast("Լրացրեք հաճախորդի անունը։", "error");
    if (!Number.isInteger(discount) || discount < 0 || discount > 100)
      return toast("Զեղչը պետք է լինի 0-ից 100 տոկոս։", "error");
    const phone = String(fd.get("phone") || "").trim();
    if (phone && !/^[\d+()\-\s]{6,30}$/.test(phone))
      return toast("Հեռախոսահամարը սխալ ձևաչափով է։", "error");
    const id = ui.modalProductId,
      existing = id ? clientBy(id) : null;
    const duplicate = state.customers.some(
      (c) =>
        c.id !== id &&
        phone &&
        c.phone.replace(/\D/g, "") === phone.replace(/\D/g, ""),
    );
    if (duplicate)
      return toast("Այս հեռախոսահամարով հաճախորդ արդեն կա։", "error");
    const payload = {
      name: name.slice(0, 100),
      kind: String(fd.get("kind") || "Ֆիզիկական անձ"),
      phone,
      address: String(fd.get("address") || "")
        .trim()
        .slice(0, 160),
      discount,
      note: String(fd.get("note") || "")
        .trim()
        .slice(0, 500),
    };
    const newId = id || makeId("client");
    const ok = saveChanges(() => {
      if (existing) Object.assign(existing, payload);
      else {
        state.customers.unshift({ id: newId, ...payload });
        state.activeCustomerId = newId;
        ensureDraft(newId);
      }
    });
    if (ok) {
      closeModal();
      if (!existing) {
        ui.view = "pos";
        ui.posStage = "shop";
        renderAll();
      }
      toast(
        existing
          ? "Հաճախորդի տվյալները թարմացվել են։"
          : "Հաճախորդն ավելացվել և ընտրվել է։",
      );
    }
  }
  function openCustomerPage(id) {
    if (!clientBy(id)) return toast("Հաճախորդը չի գտնվել։", "error");
    ui.profileCustomerId = id;
    ui.view = "customer-profile";
    renderAll();
    closeModal();
    closeMenu();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function renderCustomerProfile() {
    const host = $("customer-profile-content");
    const c = clientBy(ui.profileCustomerId);
    if (!c) {
      host.innerHTML =
        '<div class="surface-card profile-pad">Ընտրեք հաճախորդին «Հաճախորդներ» բաժնից։</div>';
      return;
    }
    const orders = customerOrders(c.id);
    host.innerHTML = `<div class="profile-head surface-card"><div><button type="button" class="button button-secondary" data-action="back-customers">${icon("arrow-left")} Բոլոր հաճախորդները</button><div class="profile-person"><span class="client-avatar">${esc(initials(c.name))}</span><div><h2>${esc(c.name)}</h2><p>${esc(c.phone || "Հեռախոս չկա")} · ${esc(c.kind)}</p></div></div></div><div class="profile-numbers"><div><small>Պատվերներ</small><strong>${orders.length}</strong></div><div><small>Գնումներ</small><strong>${money(clientSpent(c.id))}</strong></div><div><small>Պարտք</small><strong>${money(clientDebt(c.id))}</strong></div></div></div>
    <div class="profile-heading"><div><h2>Գնված ապրանքներ և առաքման վիճակ</h2><p>Ստուգեք յուրաքանչյուր ապրանքը, փոխեք քանակը կամ նշեք՝ հասած է, թե ճանապարհին։</p></div><button class="button button-primary" type="button" data-action="select-client" data-id="${esc(c.id)}">${icon("plus")} Նոր պատվեր</button></div>
    ${orders.length ? orders.map((o) => `<article class="profile-order surface-card"><div class="profile-order-head"><div><strong>Պատվեր ${esc(o.id)}</strong><small>${dateFormat(o.createdAt)} · ${o.updatedAt ? "Վերջին փոփոխություն՝ " + dateFormat(o.updatedAt) + " · " : ""}${methodLabel(o.paymentMethod)}</small></div><div><strong>${money(o.total)}</strong><button type="button" class="button button-secondary table-button" data-action="show-invoice" data-id="${esc(o.id)}">${icon("receipt")} Կտրոն</button></div></div><div class="profile-items">${o.items.map((item, i) => `<div class="profile-item"><div class="profile-item-title"><strong>${esc(item.name)}</strong><small>${money(item.unitPrice)} / ${esc(item.unit)}</small></div><div class="profile-item-controls"><label>Վիճակ<select class="delivery-select" data-order="${esc(o.id)}" data-index="${i}"><option value="road" ${item.deliveryStatus !== "arrived" ? "selected" : ""}>Ճանապարհին</option><option value="arrived" ${item.deliveryStatus === "arrived" ? "selected" : ""}>Հասած</option></select></label><label>Քանակ<input type="number" min="0" step="1" value="${item.qty}" data-profile-quantity="${esc(o.id)}" data-index="${i}"></label><button type="button" class="button button-outline-orange table-button" data-action="update-order-item" data-id="${esc(o.id)}" data-index="${i}">Պահպանել</button><button type="button" class="button button-delete-product table-button" data-action="remove-order-item" data-id="${esc(o.id)}" data-index="${i}">${icon("trash")} Հեռացնել</button></div></div>`).join("")}</div><div class="profile-order-footer"><span>Ընդհանուր՝ ${money(o.total)}</span>${o.refundDue ? `<span style="color:#be123c">Վերադարձ/հաշվանցում՝ ${money(o.refundDue)}</span>` : ""}<span>${orderDebt(o) ? `Պարտք՝ ${money(orderDebt(o))}` : "Պարտք չկա"}</span></div></article>`).join("") : '<div class="surface-card profile-pad">Այս հաճախորդը դեռ պատվերներ չունի։</div>'}`;
  }
  function updateConfirmedItem(orderId, index, qty, remove = false) {
    if (remove && !requireMasterAdmin("Պատվերից ապրանք հեռացնելը")) return;
    const o = state.orders.find((x) => x.id === orderId),
      i = Number(index);
    const item = o?.items[i];
    if (!item) return toast("Ապրանքի տողը չի գտնվել։", "error");
    const newQty = remove ? 0 : Number(qty);
    if (!Number.isInteger(newQty) || newQty < 0)
      return toast("Նշեք ճիշտ քանակ։", "error");
    if (newQty === item.qty) return toast("Քանակը փոփոխված չէ։", "info");
    const product = productBy(item.productId),
      delta = item.qty - newQty;
    if (delta < 0 && (!product || product.stock < -delta))
      return toast("Պահեստում բավարար քանակ չկա։", "error");
    if (delta < 0)
      return toast(
        "Գրանցված պատվերի քանակը կարելի է միայն նվազեցնել։ Լրացուցիչ ապրանքի համար ձևակերպեք նոր պատվեր։",
        "error",
      );
    const newItems = o.items
      .map((x, j) => (j === i ? { ...x, qty: newQty } : x))
      .filter((x) => x.qty > 0);
    const subtotal = newItems.reduce((sum, x) => sum + x.qty * x.unitPrice, 0);
    const discount = Math.round(
        (subtotal * (Number(o.discountPct) || 0)) / 100,
      ),
      newTotal = subtotal - discount;
    const oldPaid = paidAmount(o),
      overpay = Math.max(0, oldPaid - newTotal);
    const message = `${item.name}: ${item.qty} → ${newQty} ${item.unit}.\nՊատվերի նոր գումար՝ ${money(newTotal)}.${overpay ? `\nՎերադարձի / հաշվանցման ենթակա՝ ${money(overpay)} (փաստացի վերադարձը պետք է առանձին կատարել)` : ""}\nՀաստատե՞լ փոփոխությունը։`;
    if (!window.confirm(message)) return;
    const ok = saveChanges(() => {
      if (product) {
        product.stock += delta;
        state.stockMovements.push({
          id: makeId("move"),
          productId: product.id,
          amount: delta,
          reason: `Պատվերի ուղղում ${orderId}`,
          date: new Date().toISOString(),
        });
      }
      o.items = newItems;
      o.subtotal = subtotal;
      o.discountAmount = discount;
      o.total = newTotal;
      if (overpay) {
        o.refundDue = (Number(o.refundDue) || 0) + overpay;
        o.paidAtOrder = Math.max(0, Number(o.paidAtOrder) - overpay);
      }
      o.adjustments = o.adjustments || [];
      o.adjustments.push({
        date: new Date().toISOString(),
        item: item.name,
        from: item.qty,
        to: newQty,
        refundDue: overpay,
      });
    }, "Պատվերի ապրանքը թարմացվեց։");
    if (ok) {
      renderCustomerProfile();
      if (overpay)
        toast(
          `Ուշադրություն՝ ${money(overpay)} գումարը պետք է վերադարձնել կամ հաշվանցել։`,
          "info",
        );
    }
  }
  function openCreateDebt(id) {
    const c = clientBy(id);
    if (!c) return;
    const available = customerOrders(id).filter(
      (o) => Number(o.paidAtOrder || 0) > 0,
    );
    if (!available.length)
      return toast(
        "Այս հաճախորդը չունի պատվեր, որի վրա կարելի է պարտք ձևակերպել։",
        "error",
      );
    const body = `<div class="notice-box">${icon("info")} Պարտքը կկապվի ընտրված պատվերին։ Եթե գումարն արդեն փաստացի ստացվել է, նախ ճշտեք հաշվապահական տվյալները։</div><div class="form-field" style="margin-top:18px"><label for="debt-order">Պատվեր</label><select id="debt-order">${available.map((o) => `<option value="${esc(o.id)}">${esc(o.id)} · ${money(o.total)} · վճարված՝ ${money(paidAmount(o))}</option>`).join("")}</select></div><div class="form-field" style="margin-top:16px"><label for="debt-amount">Պարտքի գումար (֏)</label><input id="debt-amount" type="number" min="1" step="1" placeholder="Նշեք պարտքի գումարը"></div><div class="form-field" style="margin-top:16px"><label for="debt-note">Նշում</label><input id="debt-note" maxlength="180" placeholder="Պարտքի պատճառը…"></div>`;
    const footer = `${cancelBtn}<button type="button" class="button button-primary" data-action="save-new-debt" data-id="${esc(id)}">${icon("check-circle")} Գրանցել պարտքը</button>`;
    openModal({
      title: `Պարտք ձևակերպել · ${c.name}`,
      subtitle: "Պարտքը կապվում է ընտրված պատվերին",
      ico: "wallet",
      body,
      footer,
      medium: true,
    });
  }
  function saveNewDebt(id) {
    const order = state.orders.find(
        (o) => o.id === $("debt-order")?.value && o.customerId === id,
      ),
      amount = Number($("debt-amount")?.value);
    if (
      !order ||
      !Number.isInteger(amount) ||
      amount < 1 ||
      amount > Number(order.paidAtOrder || 0)
    )
      return toast(
        "Պարտքը չի կարող գերազանցել պատվերի հաշվառված վճարված գումարը։",
        "error",
      );
    const ok = saveChanges(() => {
      order.paidAtOrder -= amount;
      order.paymentMode = "credit";
      order.debtNotes = order.debtNotes || [];
      order.debtNotes.push({
        amount,
        date: new Date().toISOString(),
        note: String($("debt-note")?.value || "").slice(0, 180),
      });
    });
    if (ok) {
      closeModal();
      toast(`Պարտք գրանցվեց՝ ${money(amount)}։`);
    }
  }
  function openCustomerDetails(id) {
    const c = clientBy(id);
    if (!c) return toast("Հաճախորդը չի գտնվել։", "error");
    const orders = customerOrders(c.id),
      debt = clientDebt(c.id);
    const history = orders.length
      ? orders
          .map(
            (o) =>
              `<div class="history-row"><div><strong>${esc(o.id)} · ${dateFormat(o.createdAt)}</strong><span>${o.items.reduce((sum, x) => sum + x.qty, 0)} միավոր · ${paymentState(o) === "paid" ? "Վճարված է" : `Պարտք՝ ${money(orderDebt(o))}`}</span>${(o.payments || []).length ? `<div style="margin-top:7px;color:#059669;font-size:10px">${(o.payments || []).map((p) => `Մարում՝ ${money(p.amount)} (${shortDate(p.date)})`).join(" · ")}</div>` : ""}</div><div style="text-align:right"><div class="history-amount">${money(o.total)}</div><button class="button button-ghost table-button" data-action="show-invoice" data-id="${esc(o.id)}" type="button">${icon("eye")} Կտրոն</button></div></div>`,
          )
          .join("")
      : `<div class="empty-mini">Այս հաճախորդը դեռ պատվերներ չունի։</div>`;
    const body = `<div class="customer-detail-top"><span class="client-avatar">${esc(initials(c.name))}</span><div><strong>${esc(c.name)}</strong><p>${esc(c.kind)} · ${esc(c.phone || "Հեռախոս չկա")}</p><p>${esc(c.address || "Հասցե նշված չէ")}</p></div></div><div class="customer-facts"><div class="customer-fact"><small>Պատվերներ</small><strong>${num(orders.length)}</strong></div><div class="customer-fact"><small>Ընդհանուր գնումներ</small><strong>${money(clientSpent(c.id))}</strong></div><div class="customer-fact"><small>Մնացած պարտք</small><strong style="color:${debt ? "#e11d48" : "#059669"}">${money(debt)}</strong></div></div>${c.note ? `<div class="modal-note">${esc(c.note)}</div>` : ""}<div class="history-title">Պատվերների և մարումների պատմություն <span style="font-size:10px;color:#94a3b8">${orders.length} պատվեր</span></div>${history}`;
    const footer = `<span class="footer-helper">Մշտական զեղչ՝ ${c.discount || 0}%</span><button type="button" class="button button-secondary" data-action="edit-customer" data-id="${esc(c.id)}">${icon("edit")} Խմբագրել</button>${debt ? `<button type="button" class="button button-outline-orange" data-action="pay-customer" data-id="${esc(c.id)}">${icon("wallet")} Մարել պարտքը</button>` : ""}<button class="button button-primary" type="button" data-action="select-client" data-id="${esc(c.id)}">${icon("plus")} Նոր պատվեր</button>`;
    openModal({
      title: "Հաճախորդի քարտ",
      subtitle: "Տվյալներ, բոլոր պատվերները և վճարումները",
      ico: "users",
      body,
      footer,
      medium: true,
    });
    ui.modalKind = "customer-details";
  }

  function openPaymentModal(customerId) {
    const c = clientBy(customerId),
      debt = clientDebt(customerId);
    if (!c || debt <= 0)
      return toast("Այս հաճախորդը չմարված պարտք չունի։", "info");
    const dueOrders = customerOrders(customerId)
      .filter((o) => orderDebt(o) > 0)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const body = `<div class="payment-hero"><div><span>ՉՄԱՐՎԱԾ ԳՈՒՄԱՐ</span><strong>${money(debt)}</strong></div>${icon("wallet", 30)}</div><div class="form-field"><label for="payment-amount">Մարման գումար (֏) <span class="required">*</span></label><input id="payment-amount" type="number" min="1" max="${debt}" step="1" value="${debt}"><small>Կարող եք գրանցել մասնակի կամ ամբողջական մարում։</small></div><div class="payment-shortcuts"><button type="button" data-action="payment-shortcut" data-percent="25">25% պարտքից</button><button type="button" data-action="payment-shortcut" data-percent="50">50% պարտքից</button><button type="button" data-action="payment-shortcut" data-percent="100">Ամբողջությամբ</button></div><div class="form-field" style="margin-top:18px"><label for="repayment-method">Վճարման եղանակ</label><select id="repayment-method" class="field-select" style="width:100%"><option value="cash">Կանխիկ</option><option value="transfer">Փոխանցում</option></select></div><div class="form-field" style="margin-top:18px"><label for="payment-note">Վճարման նշում</label><input id="payment-note" type="text" maxlength="180" placeholder="Օր.՝ կանխիկ մարում"></div><div class="debt-preview"><span>Մարումից հետո կմնա</span><strong id="payment-remaining">${money(0)}</strong></div><div class="modal-note">${icon("info", 16)} Մարումը կգրանցվի ${dueOrders.length} չմարված պատվերից ամենահներին՝ ըստ հերթականության։</div>`;
    const footer = `${cancelBtn}<button type="button" class="button button-primary" data-action="save-payment" data-id="${esc(customerId)}">${icon("check-circle")} Գրանցել մարումը</button>`;
    openModal({
      title: `Պարտքի մարում · ${c.name}`,
      subtitle: "Գրանցեք հաճախորդից ստացված գումարը",
      ico: "wallet",
      body,
      footer,
      medium: true,
    });
    ui.modalKind = "payment";
    ui.modalProductId = customerId;
  }
  function updatePaymentPreview() {
    if (ui.modalKind !== "payment") return;
    const due = clientDebt(ui.modalProductId),
      amount = Math.round(Number($("payment-amount")?.value) || 0);
    if ($("payment-remaining"))
      $("payment-remaining").textContent = money(Math.max(0, due - amount));
  }
  function savePayment(id) {
    const due = clientDebt(id),
      amount = Number($("payment-amount")?.value),
      note = String($("payment-note")?.value || "")
        .trim()
        .slice(0, 180),
      paymentMethod =
        $("repayment-method")?.value === "transfer" ? "transfer" : "cash";
    if (!Number.isInteger(amount) || amount < 1 || amount > due)
      return toast(
        `Մարումը պետք է լինի 1-ից ${money(due)} միջակայքում։`,
        "error",
      );
    const ok = saveChanges(() => {
      let remaining = amount;
      const dueOrders = customerOrders(id)
        .filter((o) => orderDebt(o) > 0)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      for (const o of dueOrders) {
        if (remaining <= 0) break;
        const use = Math.min(remaining, orderDebt(o));
        o.payments = o.payments || [];
        o.payments.push({
          id: makeId("payment"),
          amount: use,
          date: new Date().toISOString(),
          note,
          paymentMethod,
        });
        remaining -= use;
      }
    });
    if (ok) {
      closeModal();
      toast(
        `${money(amount)} մարումը գրանցված է։ Մնաց՝ ${money(clientDebt(id))}։`,
      );
      void notifyViber("payment", {
        customer: clientBy(id)?.name || "Հաճախորդ",
        amount,
        remaining: clientDebt(id),
        paymentMethod: methodLabel(paymentMethod),
      });
    }
  }

  function openRestock(id) {
    if (!requireMasterAdmin("Պահեստ համալրելը")) return;
    const p = productBy(id);
    if (!p) return toast("Ապրանքը չի գտնվել։", "error");
    const body = `<div class="cart-person-row" style="margin-bottom:19px">${imageTag(p, "cart-item-img", false)}<div class="cart-person-info"><strong>${esc(p.name)}</strong><small>Ընթացիկ մնացորդ՝ ${num(p.stock)} ${esc(p.unit)}</small></div></div><form id="restock-form"><div class="form-grid"><div class="form-field full"><label for="restock-qty">Ավելացվող քանակ <span class="required">*</span></label><input id="restock-qty" type="number" min="1" max="1000000" step="1" value="10" required></div><div class="form-field full"><label for="restock-note">Նշում (ըստ ցանկության)</label><input id="restock-note" type="text" maxlength="180" placeholder="Մատակարար, առաքման օր, փաստաթուղթ…"></div></div></form><div class="modal-note">Պահեստի մնացորդը կավելանա նշված քանակով և կպահպանվի տեղային տվյալներում։</div>`;
    const footer = `${cancelBtn}<button type="submit" form="restock-form" class="button button-primary">${icon("plus")} Համալրել պահեստը</button>`;
    openModal({
      title: "Պահեստի համալրում",
      subtitle: "Ավելացրեք նոր մուտք եղած ապրանքները",
      ico: "boxes",
      body,
      footer,
    });
    ui.modalKind = "restock";
    ui.modalProductId = id;
  }
  function saveRestock() {
    if (!requireMasterAdmin("Պահեստ համալրելը")) return;
    const p = productBy(ui.modalProductId),
      qty = Number($("restock-qty")?.value),
      note = String($("restock-note")?.value || "").trim();
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > 1000000)
      return toast("Նշեք ճիշտ դրական քանակ։", "error");
    const ok = saveChanges(() => {
      p.stock += qty;
      state.stockMovements.push({
        id: makeId("move"),
        productId: p.id,
        amount: qty,
        reason: note || "Պահեստի համալրում",
        date: new Date().toISOString(),
      });
    });
    if (ok) {
      closeModal();
      toast(`${p.name}՝ +${qty} ${p.unit} ավելացվեց պահեստին։`);
      void notifyViber("restock", {
        product: p.name,
        quantity: qty,
        unit: p.unit,
        stock: p.stock,
      });
    }
  }

  function formatAmd(val) {
    const n = Math.round(Number(val) || 0);
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'");
  }

  function armenianNumberWords(num) {
    const n = Math.floor(Math.abs(Number(num) || 0));
    if (n === 0) return "զրո";
    const ones = ["", "մեկ", "երկու", "երեք", "չորս", "հինգ", "վեց", "յոթ", "ութ", "ինը"];
    const tens = ["", "տաս", "քսան", "երեսուն", "քառասուն", "հիսուն", "վաթսուն", "յոթանասուն", "ութսուն", "իննսուն"];
    const hundreds = ["", "հարյուր", "երկու հարյուր", "երեք հարյուր", "չորս հարյուր", "հինգ հարյուր", "վեց հարյուր", "յոթ հարյուր", "ութ հարյուր", "ինը հարյուր"];
    const scales = [
      { v: 1000000000, s: "միլիարդ" },
      { v: 1000000, s: "միլիոն" },
      { v: 1000, s: "հազար" }
    ];
    let rem = n;
    const parts = [];
    for (const sc of scales) {
      if (rem >= sc.v) {
        const q = Math.floor(rem / sc.v);
        rem %= sc.v;
        if (sc.v === 1000) {
          const prefix = q === 1 ? "" : `${hundreds[Math.floor(q / 100)]} ${tens[Math.floor((q % 100) / 10)]} ${ones[q % 10]}`.replace(/\s+/g, " ").trim() + " ";
          parts.push(`${prefix}հազար`.trim());
        } else {
          const chunk = `${hundreds[Math.floor(q / 100)]} ${tens[Math.floor((q % 100) / 10)]} ${ones[q % 10]}`.replace(/\s+/g, " ").trim();
          parts.push(`${chunk} ${sc.s}`.trim());
        }
      }
    }
    if (rem > 0) {
      parts.push(`${hundreds[Math.floor(rem / 100)]} ${tens[Math.floor((rem % 100) / 10)]} ${ones[rem % 10]}`.replace(/\s+/g, " ").trim());
    }
    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  function openInvoice(id) {
    const o = state.orders.find((x) => x.id === id);
    if (!o) return toast("Պատվերը չի գտնվել։", "error");
    const c = clientBy(o.customerId);
    const items = Array.isArray(o.items) ? o.items : [];
    const totalNum = Math.round(Number(o.total) || 0);
    const words = armenianNumberWords(totalNum);
    const operatorName = (signedInAdmin && signedInAdmin.name) || o.operatorName || "OprAdmin";
    const dateStr = (() => {
      try {
        const d = new Date(o.createdAt || Date.now());
        if (Number.isNaN(d.getTime())) return String(o.createdAt || "");
        const dd = String(d.getDate()).padStart(2, "0");
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const yy = String(d.getFullYear()).slice(-2);
        return `${dd}.${mm}.${yy}`;
      } catch (_) {
        return String(o.createdAt || "");
      }
    })();

    const rows = items
      .map((item, idx) => {
        const qty = Number(item.qty) || 0;
        const unitPrice = Number(item.unitPrice) || 0;
        const lineSum = qty * unitPrice;
        const code = item.code || item.id || String(10000 + idx + 1);
        const sku = item.sku || "";
        const unit = item.unit || "հատ";
        return `<tr>
          <td class="num-col">${esc(code)}</td>
          <td class="sku-col">${esc(sku)}</td>
          <td class="name-col">${esc(item.name || "")}</td>
          <td class="qty-col">${esc(num(qty))}</td>
          <td class="unit-col">${esc(unit)}</td>
          <td class="price-col">${esc(formatAmd(unitPrice))}</td>
          <td class="sum-col">${esc(formatAmd(lineSum))}</td>
        </tr>`;
      })
      .join("");

    const body = `
      <div id="invoice-paper" class="invoice-paper waybill-paper">
        <div class="waybill-top">
          <div class="waybill-title">Ելքի ապրանքագիր N ${esc(o.id)} առ ${esc(dateStr)}</div>
          <div class="waybill-oper">Օպեր՝ ${esc(operatorName)}</div>
        </div>
        <div class="waybill-line-under-title">Բաց թողեց</div>

        <div class="waybill-meta-grid">
          <div class="waybill-meta-left">
            <div class="waybill-meta-row"><span>Մատակարար</span><strong>HAKK GROUP</strong></div>
            <div class="waybill-meta-row"><span>Գնորդ</span><strong>${esc(o.customerName || c?.name || "Հաճախորդ")}</strong></div>
            <div class="waybill-meta-row"><span>Պահեստ</span><strong>Հիմնական պահեստ</strong></div>
          </div>
          <div class="waybill-meta-right">
            <div class="waybill-project">Պրոեկտ</div>
          </div>
        </div>

        <table class="waybill-table">
          <thead>
            <tr>
              <th>Կոդ</th>
              <th>Արտիկուլ</th>
              <th>Ապրանք</th>
              <th>Քանակը</th>
              <th>Չափ.<br>միավոր</th>
              <th>Գինը</th>
              <th>Գումարը</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
          <tfoot>
            <tr class="waybill-total-row">
              <td colspan="6" class="waybill-total-label">Ընդամենը՝</td>
              <td class="waybill-total-val">${esc(formatAmd(totalNum))}</td>
            </tr>
          </tfoot>
        </table>

        <div class="waybill-thanks">Շնորհակալություն գնումների համար</div>
        <div class="waybill-summary-words">
          <div>Ընդամենը անվանումներ ${esc(String(items.length))}, ${esc(formatAmd(totalNum))} AMD գումարի</div>
          <div>${esc(words)} AMD 00.</div>
        </div>

        <div class="waybill-sign-row">
          <div class="waybill-sign-box"><span>Բաց թողեց</span><div class="waybill-sign-line"></div></div>
          <div class="waybill-sign-box"><span>Ստացավ</span><div class="waybill-sign-line"></div></div>
        </div>
      </div>
    `;

    const footer = `<span class="footer-helper">Ելքի ապրանքագիր</span>${cancelBtn}<button type="button" class="button button-primary" data-action="print-invoice">${icon("printer")} Տպել կտրոնը</button>`;
    openModal({
      title: "Հաշիվ-ապրանքագիր / Կտրոն",
      subtitle: `Պատվեր ${o.id} · ${dateFormat(o.createdAt)}`,
      ico: "receipt",
      body,
      footer,
      wide: true,
      printable: true,
    });
    ui.modalKind = "invoice";
  }


// WAYBILL_IFRAME_PRINT_V4
  function printInvoiceClean() {
    const paper = document.getElementById("invoice-paper");
    if (!paper) {
      window.print();
      return;
    }
    const oldFrame = document.getElementById("waybill-print-frame");
    if (oldFrame) oldFrame.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "waybill-print-frame";
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.setAttribute("aria-hidden", "true");
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow && iframe.contentWindow.document;
    if (!doc) {
      window.print();
      return;
    }

    doc.open();
    doc.write(`<!doctype html>
<html lang="hy">
<head>
  <meta charset="utf-8">
  <title>Ելքի ապրանքագիր</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111827;
      font-family: "Noto Sans Armenian", Arial, sans-serif;
    }
    .waybill-paper {
      width: 100%;
      background: #ffffff;
      color: #111827;
    }
    .waybill-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 16px;
    }
    .waybill-title {
      font-size: 16px;
      font-weight: 700;
      font-style: italic;
    }
    .waybill-oper {
      font-size: 12px;
      color: #334155;
    }
    .waybill-line-under-title {
      border-top: 1px solid #475569;
      margin: 6px 0 14px;
      padding-top: 4px;
      font-size: 11px;
      color: #334155;
      width: 240px;
    }
    .waybill-meta-grid {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
      font-size: 12px;
    }
    .waybill-meta-left {
      display: grid;
      gap: 4px;
    }
    .waybill-meta-row {
      display: grid;
      grid-template-columns: 95px 1fr;
      gap: 8px;
    }
    .waybill-meta-row span {
      color: #475569;
    }
    .waybill-project {
      font-size: 12px;
      color: #334155;
      padding-right: 90px;
    }
    .waybill-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    .waybill-table th,
    .waybill-table td {
      border: 1px solid #475569;
      padding: 5px 8px;
      line-height: 1.25;
    }
    .waybill-table thead th {
      background: #f8fafc;
      font-weight: 700;
      text-align: center;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .waybill-table td.num-col,
    .waybill-table td.sku-col {
      text-align: center;
      white-space: nowrap;
    }
    .waybill-table td.name-col {
      text-align: left;
    }
    .waybill-table td.qty-col,
    .waybill-table td.price-col,
    .waybill-table td.sum-col {
      text-align: right;
      white-space: nowrap;
    }
    .waybill-table td.unit-col {
      text-align: center;
      white-space: nowrap;
    }
    .waybill-total-row td {
      border-top: 1.5px solid #111827;
      font-weight: 700;
    }
    .waybill-total-label {
      text-align: right;
      border-left: none !important;
      border-bottom: none !important;
    }
    .waybill-total-val {
      text-align: right;
    }
    .waybill-thanks {
      margin-top: 14px;
      font-size: 11.5px;
      font-style: italic;
      color: #334155;
    }
    .waybill-summary-words {
      margin-top: 10px;
      font-size: 12px;
      line-height: 1.45;
    }
    .waybill-sign-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 48px;
      margin-top: 22px;
    }
    .waybill-sign-box {
      display: flex;
      align-items: flex-end;
      gap: 10px;
      font-size: 12px;
    }
    .waybill-sign-line {
      flex: 1;
      border-bottom: 1px solid #334155;
      height: 16px;
    }
  </style>
</head>
<body>${paper.outerHTML}</body>
</html>`);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (_) {
        window.print();
      }
      setTimeout(() => {
        if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }, 120);
  }

  function confirmReset() {
    if (!requireMasterAdmin("Տվյալները զրոյացնելը")) return;
    const body = `<div class="notice-box">${icon("alert-triangle")}<span><strong>Ուշադրություն։</strong> Այս գործողությունը կջնջի բոլոր հաճախորդները, ապրանքները, պատվերները, պարտքերն ու պատմությունը և կմաքրի տվյալները։ Նախ կատարեք պահուստավորում, եթե դրանք ձեզ անհրաժեշտ են։</span></div>`;
    const footer = `${cancelBtn}<button class="button button-danger" data-action="reset-confirm" type="button">${icon("refresh-cw")} Մաքրել բոլոր տվյալները</button>`;
    openModal({
      title: "Մաքրել բոլոր տվյալները",
      subtitle: "Գործողությունն անշրջելի է առանց պահուստային ֆայլի",
      ico: "alert-triangle",
      body,
      footer,
    });
    ui.modalKind = "reset";
  }
  async function resetData() {
    if (!requireMasterAdmin("Տվյալները զրոյացնելը")) return;
    const nowIso = new Date().toISOString();
    const fresh = emptyState();
    fresh.version = 1;
    fresh.updatedAt = nowIso;
    fresh.lastResetAt = nowIso;
    fresh.activities = [];
    fresh.stockMovements = [];
    fresh.orders = [];
    fresh.customers = [];
    fresh.products = [];
    fresh.drafts = {};
    fresh.activeCustomerId = null;

    state = fresh;
    const emptySerialized = JSON.stringify(fresh);

    try {
      localStorage.setItem(STORAGE_KEY, emptySerialized);
      const sharedKey = typeof SHARED_STATE_KEY_V6 !== "undefined" ? SHARED_STATE_KEY_V6 : "hak_group_pos_shared_state_v1";
      localStorage.setItem(sharedKey, emptySerialized);
      if (typeof SHARED_DATA_KEY !== "undefined" && SHARED_DATA_KEY) {
        localStorage.setItem(SHARED_DATA_KEY, emptySerialized);
      }
      localStorage.setItem("hak_group_pos_last_reset_at", nowIso);

      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (
          k !== STORAGE_KEY &&
          k !== sharedKey &&
          k !== ACCOUNTS_KEY &&
          k !== "hak_group_pos_last_reset_at" &&
          (k.includes("hak") || k.includes("pos") || k.includes("shared") || k.includes("state") || k.includes("draft") || k.includes("order") || k.includes("customer"))
        ) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
      sessionStorage.setItem("hak_group_pos_just_reset", nowIso);
    } catch (e) {
      console.error("Reset storage cleanup error:", e);
    }

    try {
      if (typeof sheetsEnabled !== "undefined" && sheetsEnabled) {
        const accId = (typeof signedInAdmin !== "undefined" && signedInAdmin && signedInAdmin.id) || "shared";
        await fetch("/api/sheets/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ adminId: accId, state: fresh, resetAt: nowIso })
        }).catch(() => {});
      }
      if (typeof syncAccountsAndStateNowV6 === "function") {
        await syncAccountsAndStateNowV6();
      }
    } catch (_) {}

    closeModal();
    ui.view = "pos";
    ui.posStage = "choose";
    ui.clientQuery = "";
    ui.productQuery = "";
    ui.category = "all";
    if ($("quick-client-search")) $("quick-client-search").value = "";
    if ($("product-search")) $("product-search").value = "";
    renderAll();
    toast("Բոլոր տվյալները (հաճախորդներ, վաճառքներ, ապրանքներ և պատմությունը) ջնջված են։");
  }

  function downloadBlob(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const fileDate = () => new Date().toISOString().slice(0, 10);
  function exportJson() {
    const data = { ...state, exportedAt: new Date().toISOString() };
    downloadBlob(
      JSON.stringify(data, null, 2),
      `HAKK GROUP-backup-${fileDate()}.json`,
      "application/json;charset=utf-8",
    );
    toast("Տվյալների պահուստային ֆայլը պատրաստ է։");
  }
  function csvCell(value) {
    let v = String(value ?? "");
    if (/^[=+@-]/.test(v.trim())) v = "'" + v;
    return `"${v.replace(/"/g, '""')}"`;
  }
  function exportCsv() {
    const headers = [
      "Պատվեր",
      "Հաճախորդ",
      "Ամսաթիվ",
      "Ենթագումար (AMD)",
      "Զեղչ (%)",
      "Ընդհանուր (AMD)",
      "Վճարված (AMD)",
      "Վճարման եղանակ",
      "Պարտք (AMD)",
      "Վիճակ",
    ];
    const rows = state.orders.map((o) => [
      o.id,
      clientBy(o.customerId)?.name || o.customerName || "",
      dateFormat(o.createdAt),
      o.subtotal,
      o.discountPct,
      o.total,
      paidAmount(o),
      methodLabel(o.paymentMethod),
      orderDebt(o),
      paymentState(o) === "paid" ? "Վճարված" : "Պարտքով",
    ]);
    const content =
      "\ufeff" +
      [headers, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
    downloadBlob(
      content,
      `HAKK GROUP-orders-${fileDate()}.csv`,
      "text/csv;charset=utf-8",
    );
    toast("Պատվերների CSV աղյուսակը պատրաստ է։");
  }
  function validateImport(input) {
    if (
      !input ||
      input.version !== 1 ||
      !Array.isArray(input.products) ||
      !Array.isArray(input.customers) ||
      !Array.isArray(input.orders)
    )
      throw new Error("Ֆայլը HAKK GROUP պահուստ չէ։");
    if (
      input.products.length > 10000 ||
      input.customers.length > 10000 ||
      input.orders.length > 50000
    )
      throw new Error("Ֆայլը չափազանց մեծ է։");
    for (const p of input.products)
      if (
        !p ||
        typeof p.id !== "string" ||
        typeof p.name !== "string" ||
        !Number.isInteger(p.price) ||
        p.price < 0 ||
        !Number.isInteger(p.stock) ||
        p.stock < 0
      )
        throw new Error("Ապրանքների տվյալները սխալ են։");
    for (const c of input.customers)
      if (!c || typeof c.id !== "string" || typeof c.name !== "string")
        throw new Error("Հաճախորդների տվյալները սխալ են։");
    for (const o of input.orders)
      if (
        !o ||
        typeof o.id !== "string" ||
        !Array.isArray(o.items) ||
        !Number.isInteger(o.total) ||
        o.total < 0
      )
        throw new Error("Պատվերների տվյալները սխալ են։");
    return true;
  }
  async function readBackup(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024)
      return toast("Ընտրեք մինչև 8 ՄԲ JSON ֆայլ։", "error");
    try {
      const imported = JSON.parse(await file.text());
      validateImport(imported);
      ui.pendingImport = imported;
      const body = `<div class="notice-box">${icon("alert-triangle")}<span>Ներմուծելիս ձեր ընթացիկ ապրանքները, հաճախորդները, պատվերներն ու պարտքերը կփոխարինվեն ֆայլի տվյալներով։ Խորհուրդ ենք տալիս նախ պահուստավորել ընթացիկ վիճակը։</span></div><div class="customer-facts" style="margin:17px 0 0"><div class="customer-fact"><small>Ապրանքներ</small><strong>${imported.products.length}</strong></div><div class="customer-fact"><small>Հաճախորդներ</small><strong>${imported.customers.length}</strong></div><div class="customer-fact"><small>Պատվերներ</small><strong>${imported.orders.length}</strong></div></div>`;
      const footer = `${cancelBtn}<button class="button button-primary" type="button" data-action="import-confirm">${icon("upload")} Ներմուծել տվյալները</button>`;
      openModal({
        title: "Վերականգնել պահուստից",
        subtitle: "Ստուգեք, որ ճիշտ JSON ֆայլն եք ընտրել",
        ico: "upload",
        body,
        footer,
      });
      ui.modalKind = "import";
    } catch (e) {
      toast(e.message || "Ֆայլը հնարավոր չէ կարդալ։", "error");
    }
  }
  function applyBackup() {
    if (!requireMasterAdmin("Պահուստ ներմուծելը")) return;
    const imported = ui.pendingImport;
    if (!imported) return toast("Պահուստային ֆայլ ընտրված չէ։", "error");
    const ok = saveChanges(() => {
      state = {
        ...emptyState(),
        ...deepCopy(imported),
        drafts:
          imported.drafts && typeof imported.drafts === "object"
            ? deepCopy(imported.drafts)
            : {},
      };
      if (!clientBy(state.activeCustomerId)) state.activeCustomerId = null;
    });
    if (ok) {
      closeModal();
      ui.pendingImport = null;
      ui.view = "pos";
      ui.posStage = "choose";
      renderAll();
      toast("Տվյալները հաջողությամբ վերականգնվել են։");
    }
  }

  document.addEventListener("click", (event) => {
    if (event.target.classList.contains("modal-backdrop")) {
      closeModal();
      return;
    }
    const button = event.target.closest("[data-action]");
    if (!button || button.disabled) return;
    const action = button.dataset.action,
      id = button.dataset.id;
    switch (action) {
      case "navigate":
        ui.view = button.dataset.view;
        if (ui.view === "pos") ui.posStage = "choose";
        renderAll();
        closeMenu();
        window.scrollTo({ top: 0, behavior: "smooth" });
        break;
      case "toggle-menu":
        toggleMenu();
        break;
      case "new-customer":
        openCustomerForm();
        break;
      case "new-product":
        openProductForm();
        break;
      case "select-client":
        selectClient(id);
        break;
      case "focus-clients":
        openClientPicker();
        break;
      case "change-client":
        openClientPicker();
        break;
      case "select-category":
        ui.category = button.dataset.category;
        renderCategories();
        renderProducts();
        break;
      case "toggle-stock-filter":
        ui.stockOnly = !ui.stockOnly;
        renderProducts();
        break;
      case "quick-add":
        addItem(id);
        break;
      case "product-qty-increase":
        setProductCardQty(
          id,
          (getDraft().items.find((i) => i.productId === id)?.qty || 0) + 1,
        );
        break;
      case "product-qty-decrease":
        setProductCardQty(
          id,
          (getDraft().items.find((i) => i.productId === id)?.qty || 0) - 1,
        );
        break;
      case "product-details":
        openProductDetails(id);
        break;
      case "close-modal":
        closeModal();
        break;
      case "detail-increase":
        updateDetailQty(ui.modalQty + 1);
        break;
      case "detail-decrease":
        updateDetailQty(ui.modalQty - 1);
        break;
      case "detail-add":
        updateDetailQty($("detail-qty")?.value);
        addItem(ui.modalProductId, ui.modalQty);
        break;
      case "item-increase":
        changeItemQty(
          id,
          (getDraft().items.find((i) => i.productId === id)?.qty || 0) + 1,
        );
        break;
      case "item-decrease":
        changeItemQty(
          id,
          (getDraft().items.find((i) => i.productId === id)?.qty || 0) - 1,
        );
        break;
      case "item-remove":
        changeItemQty(id, 0);
        break;
      case "clear-cart":
        clearCart();
        break;

      case "payment-method":
        saveChanges(() => {
          ensureDraft().paymentMethod =
            button.dataset.method === "transfer" ? "transfer" : "cash";
        });
        break;
      case "confirm-order":
        confirmOrder();
        break;
      case "show-invoice":
        openInvoice(id);
        break;
      case "print-invoice":
        printInvoiceClean();
        break;
      case "customer-details":
        openCustomerPage(id);
        break;
      case "open-customer-page":
        openCustomerPage(id);
        break;
      case "back-customers":
        ui.view = "customers";
        renderAll();
        break;
      case "create-debt":
        openCreateDebt(id);
        break;
      case "save-new-debt":
        saveNewDebt(id);
        break;
      case "update-order-item": {
        const field = document.querySelector(
          `[data-profile-quantity="${CSS.escape(id)}"][data-index="${button.dataset.index}"]`,
        );
        updateConfirmedItem(id, button.dataset.index, field?.value);
        break;
      }
      case "remove-order-item":
        updateConfirmedItem(id, button.dataset.index, 0, true);
        break;
      case "edit-customer":
        openCustomerForm(id);
        break;
      case "pay-customer":
        openPaymentModal(id);
        break;
      case "payment-shortcut": {
        const due = clientDebt(ui.modalProductId),
          pct = Number(button.dataset.percent);
        $("payment-amount").value =
          pct === 100 ? due : Math.max(1, Math.round((due * pct) / 100));
        updatePaymentPreview();
        break;
      }
      case "save-payment":
        savePayment(id);
        break;
      case "edit-product":
        openProductForm(id);
        break;
      case "delete-product":
        confirmDeleteProduct(id);
        break;
      case "delete-product-confirm":
        deleteProduct(id);
        break;
      case "delete-customer":
        confirmDeleteCustomer(id);
        break;
      case "delete-customer-confirm":
        deleteCustomer(id);
        break;
      case "upload-product-image":
        $("product-image-file")?.click();
        break;
      case "restock":
        openRestock(id);
        break;
      case "export-json":
        exportJson();
        break;
      case "export-csv":
        exportCsv();
        break;
      case "import-json":
        $("backup-file-input").click();
        closeMenu();
        break;
      case "import-confirm":
        applyBackup();
        break;
      case "reset-data":
        confirmReset();
        closeMenu();
        break;
      case "reset-confirm":
        resetData();
        break;
      case "jump-to-order":
        $("order-panel").scrollIntoView({ behavior: "smooth", block: "start" });
        break;
      case "select-report-admin":
        ui.reportAdminId = ui.reportAdminId === id ? "all" : id;
        renderMonthlyAccumulation();
        break;
      default:
        break;
    }
  });
  $("sidebar-shade").addEventListener("click", closeMenu);

  document.addEventListener("input", (event) => {
    const t = event.target;
    switch (t.id) {
      case "quick-client-search":
        ui.clientQuery = t.value;
        renderClientsQuick();
        break;
      case "product-search":
        ui.productQuery = t.value;
        renderProducts();
        break;
      case "orders-search":
        ui.ordersQuery = t.value;
        renderOrders();
        break;
      case "customers-search":
        ui.customersQuery = t.value;
        renderCustomers();
        break;
      case "debts-search":
        ui.debtsQuery = t.value;
        renderDebts();
        break;
      case "stock-search":
        ui.inventoryQuery = t.value;
        renderStock();
        break;
      case "detail-qty":
        if (t.value !== "") updateDetailQty(t.value);
        break;
      case "payment-amount":
        updatePaymentPreview();
        break;
      case "cart-discount": {
        const value = Number(t.value);
        if (
          t.value !== "" &&
          Number.isInteger(value) &&
          value >= 0 &&
          value <= 100
        ) {
          if (
            saveQuietly(() => {
              ensureDraft().discount = value;
            })
          )
            refreshCartAmounts();
        }
        break;
      }
      case "cart-advance": {
        const value = Number(t.value),
          maximum = draftDetails(getDraft()).total;
        if (
          t.value !== "" &&
          Number.isInteger(value) &&
          value >= 0 &&
          value <= maximum
        ) {
          if (
            saveQuietly(() => {
              ensureDraft().paid = value;
            })
          )
            refreshCartAmounts();
        }
        break;
      }
      case "cart-note":
        saveQuietly(() => {
          ensureDraft().note = t.value.slice(0, 500);
        });
        break;
      default: {
        if (t.dataset.cartQty) {
          const product = productBy(t.dataset.cartQty),
            value = Number(t.value);
          if (
            product &&
            t.value !== "" &&
            Number.isInteger(value) &&
            value >= 1 &&
            value <= product.stock
          ) {
            if (
              saveQuietly(() => {
                ensureDraft().items.find(
                  (x) => x.productId === product.id,
                ).qty = value;
              })
            )
              refreshCartAmounts();
          }
        }
        break;
      }
    }
  });
  document.addEventListener("change", async (event) => {
    const t = event.target;
    if (t.dataset.productQty) {
      setProductCardQty(t.dataset.productQty, t.value);
      return;
    }
    if (t.classList.contains("delivery-select")) {
      const o = state.orders.find((x) => x.id === t.dataset.order);
      const item = o?.items[Number(t.dataset.index)];
      if (item)
        saveChanges(() => {
          item.deliveryStatus = t.value === "arrived" ? "arrived" : "road";
        }, "Առաքման վիճակը պահպանվեց։");
      return;
    }
    if (t.id === "product-image-file") {
      try {
        const data = await compressImage(t.files?.[0]);
        if (ui.modalKind === "product-form" && $("product-photo-preview")) {
          ui.productImage = data;
          $("product-photo-preview").src = data;
          toast("Նկարը պատրաստ է․ այն կպահպանվի ապրանքի հետ։");
        }
      } catch (err) {
        toast(err.message || "Նկարի մշակումը ձախողվեց։", "error");
      }
      return;
    }
    if (t.id === "backup-file-input") {
      await readBackup(t.files?.[0]);
      t.value = "";
      return;
    }
    if (t.id === "orders-filter") {
      ui.ordersFilter = t.value;
      renderOrders();
      return;
    }
    if (t.id === "inventory-filter") {
      ui.inventoryFilter = t.value;
      renderStock();
      return;
    }
    if (t.dataset.cartQty) {
      const product = productBy(t.dataset.cartQty),
        value = Number(t.value);
      if (value === 0 && t.value !== "") {
        changeItemQty(t.dataset.cartQty, 0);
        return;
      }
      if (
        !product ||
        t.value === "" ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > product.stock
      ) {
        toast("Քանակը պետք է լինի պահեստում առկա դրական ամբողջ թիվ։", "error");
        t.value =
          getDraft().items.find((x) => x.productId === t.dataset.cartQty)
            ?.qty || 1;
      }
      return;
    }
    if (t.id === "cart-discount") {
      const val = Number(t.value);
      if (t.value === "" || !Number.isInteger(val) || val < 0 || val > 100) {
        toast("Զեղչը պետք է լինի 0–100%։", "error");
        t.value = getDraft().discount || 0;
      }
      return;
    }
    if (t.id === "cart-advance") {
      const val = Number(t.value),
        total = draftDetails(getDraft()).total;
      if (t.value === "" || !Number.isInteger(val) || val < 0 || val > total) {
        toast(`Վճարումը պետք է լինի 0-ից ${money(total)}։`, "error");
        t.value = getDraft().paid || 0;
      }
      return;
    }
  });
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!["product-form", "customer-form", "restock-form"].includes(form.id))
      return;
    event.preventDefault();
    if (form.id === "product-form") saveProduct(form);
    if (form.id === "customer-form") saveCustomer(form);
    if (form.id === "restock-form") saveRestock();
  });
  document.addEventListener("keydown", (event) => {
    const modal = $("modal-root").querySelector(".modal-dialog");
    if (event.key === "Escape") {
      if (modal) closeModal();
      else closeMenu();
    }
    if (event.key !== "Tab" || !modal) return;
    const els = [
      ...modal.querySelectorAll(
        'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]):not([hidden]),select:not([disabled]),textarea:not([disabled])',
      ),
    ].filter((x) => x.getClientRects().length > 0);
    if (!els.length) return;
    if (event.shiftKey && document.activeElement === els[0]) {
      event.preventDefault();
      els[els.length - 1].focus();
    } else if (
      !event.shiftKey &&
      document.activeElement === els[els.length - 1]
    ) {
      event.preventDefault();
      els[0].focus();
    }
  });

  const authRoot = $("auth-root");
  const normalizeAdminRole = (a, fallbackIndex = 0) =>
    a.role === "master" || a.role === "operator"
      ? a.role
      : a.id === "admin1" || fallbackIndex === 0
        ? "master"
        : "operator";
  const roleLabel = (role) =>
    role === "master" ? "Մայր ադմին (լիարժեք)" : "Փոքր ադմին (վաճառք և պարտքեր)";

  const readRawAccounts = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY));
      if (!Array.isArray(raw)) return [];
      const valid = raw.filter(
        (a) =>
          a &&
          typeof a.id === "string" &&
          typeof a.name === "string" &&
          typeof a.salt === "string" &&
          typeof a.hash === "string",
      );
      return valid.map((a, idx) => ({
        ...a,
        role: normalizeAdminRole(a, idx),
      }));
    } catch {
      return [];
    }
  };
  const getAccounts = () => {
    const list = readRawAccounts();
    return list.length >= 1 ? list : null;
  };
  const secureHash = async (pin, salt) => {
    if (!window.crypto?.subtle)
      throw new Error(
        "Բրաուզերում գաղտնագրման հնարավորությունը հասանելի չէ։ Բացեք կայքը HTTPS կամ localhost հասցեով։",
      );
    const bytes = new TextEncoder().encode(pin);
    const key = await crypto.subtle.importKey("raw", bytes, "PBKDF2", false, [
      "deriveBits",
    ]);
    const result = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: Uint8Array.from(salt.match(/.{2}/g).map((x) => parseInt(x, 16))),
        iterations: 150000,
        hash: "SHA-256",
      },
      key,
      256,
    );
    return Array.from(new Uint8Array(result), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
  };
  const randomSalt = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
  const authMessage = (msg) => {
    const el = $("auth-error");
    if (el) {
      el.textContent = msg;
      el.hidden = !msg;
    }
  };

  function openManageAdminsModalV6() {
    const root = $("modal-root");
    if (!root) return;
    const accs = typeof readLocalAccountsV6 === "function" ? readLocalAccountsV6() : [];
    const isMaster = Boolean(signedInAdmin && signedInAdmin.role === "master");
    const masterCount = accs.filter((x) => x && x.role === "master").length;
    const subCount = accs.filter((x) => x && x.role !== "master").length;

    const esc = (v) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const rowsHtml = accs.length
      ? accs.map((a) => {
          const isRowMaster = a.role === "master";
          const label = esc(a.name || a.id || "Ադմին");
          const initial = esc(String(a.name || a.id || "Ա").trim().charAt(0).toUpperCase());
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 15px;border-radius:15px;border:1px solid ${isRowMaster ? "rgba(251,191,36,0.32)" : "rgba(148,163,184,0.18)"};background:${isRowMaster ? "linear-gradient(135deg,rgba(245,158,11,0.12),rgba(15,23,42,0.78))" : "rgba(15,23,42,0.58)"};margin-bottom:10px;box-shadow:0 8px 24px rgba(0,0,0,0.22);">
              <div style="display:flex;align-items:center;gap:13px;min-width:0;">
                <div style="width:42px;height:42px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;flex-shrink:0;${isRowMaster ? "background:linear-gradient(135deg,rgba(251,191,36,0.3),rgba(217,119,6,0.2));color:#fde68a;border:1px solid rgba(251,191,36,0.4);" : "background:linear-gradient(135deg,rgba(56,189,248,0.25),rgba(99,102,241,0.22));color:#bae6fd;border:1px solid rgba(125,211,252,0.32);"}">
                  ${initial}
                </div>
                <div style="min-width:0;">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong style="font-size:14.5px;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${label}</strong>
                    <span style="font-size:11px;font-weight:700;padding:2px 9px;border-radius:999px;${isRowMaster ? "background:rgba(251,191,36,0.18);color:#fcd34d;border:1px solid rgba(251,191,36,0.32);" : "background:rgba(34,197,94,0.15);color:#86efac;border:1px solid rgba(34,197,94,0.28);"}">
                      ${isRowMaster ? "★ Մայր ադմին" : "● Փոքր ադմին"}
                    </span>
                  </div>
                  <div style="font-size:12px;color:#94a3b8;margin-top:3px;">${isRowMaster ? "Համակարգի լիարժեք կառավարում" : "Աշխատանքային POS հաշիվ"} · ID: ${esc(a.id)}</div>
                </div>
              </div>
              ${isMaster && !isRowMaster ? `<button type="button" class="button button-secondary small-button" data-delete-admin-v6="${esc(a.id)}" style="border-radius:11px;padding:7px 12px;border-color:rgba(248,113,113,0.42);color:#fca5a5;background:rgba(127,29,29,0.28);font-weight:600;flex-shrink:0;">Ջնջել</button>` : ""}
            </div>
          `;
        }).join("")
      : `<div style="padding:18px;border-radius:14px;border:1px dashed rgba(148,163,184,0.25);background:rgba(15,23,42,0.45);color:#94a3b8;text-align:center;">Ադմինների հաշիվներ չեն գտնվել։</div>`;

    root.innerHTML = `
      <div class="modal-backdrop" data-close-modal="1" style="backdrop-filter:blur(10px);background:rgba(2,6,23,0.72);padding:16px;">
        <div class="modal-card" onclick="event.stopPropagation()" style="max-width:580px;width:100%;border-radius:22px;border:1px solid rgba(148,163,184,0.24);background:linear-gradient(180deg,rgba(15,23,42,0.98) 0%,rgba(9,13,26,0.99) 100%);box-shadow:0 30px 80px rgba(0,0,0,0.65),0 0 0 1px rgba(255,255,255,0.05) inset;overflow:hidden;color:#f8fafc;">
          <div class="modal-header" style="padding:19px 22px;border-bottom:1px solid rgba(148,163,184,0.15);background:radial-gradient(circle at top right,rgba(59,130,246,0.20),transparent 62%);display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div style="display:flex;align-items:center;gap:12px;">
              <div style="width:42px;height:42px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-size:19px;background:linear-gradient(135deg,rgba(59,130,246,0.28),rgba(99,102,241,0.24));border:1px solid rgba(129,140,248,0.36);box-shadow:0 8px 20px rgba(59,130,246,0.22);">🛡️</div>
              <div>
                <h3 style="margin:0;font-size:18px;font-weight:700;color:#f8fafc;">Ադմինների կառավարման վահանակ</h3>
                <div style="font-size:12px;color:#94a3b8;margin-top:2px;">Հաշիվների կառավարում և մուտքի իրավունքներ</div>
              </div>
            </div>
            <button type="button" class="icon-button" data-close-modal="1" aria-label="Փակել" style="width:36px;height:36px;border-radius:11px;background:rgba(148,163,184,0.12);border:1px solid rgba(148,163,184,0.2);color:#e2e8f0;">✕</button>
          </div>

          <div class="modal-body" style="padding:20px 22px;display:grid;gap:16px;max-height:78vh;overflow-y:auto;">
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;">
              <div style="padding:11px 13px;border-radius:13px;background:rgba(30,41,59,0.5);border:1px solid rgba(148,163,184,0.15);">
                <div style="font-size:11px;color:#94a3b8;">Ընդամենը</div>
                <div style="font-size:16px;font-weight:700;color:#93c5fd;margin-top:2px;">${accs.length}</div>
              </div>
              <div style="padding:11px 13px;border-radius:13px;background:rgba(30,41,59,0.5);border:1px solid rgba(148,163,184,0.15);">
                <div style="font-size:11px;color:#94a3b8;">Մայր ադմին</div>
                <div style="font-size:16px;font-weight:700;color:#fde68a;margin-top:2px;">${masterCount}</div>
              </div>
              <div style="padding:11px 13px;border-radius:13px;background:rgba(30,41,59,0.5);border:1px solid rgba(148,163,184,0.15);">
                <div style="font-size:11px;color:#94a3b8;">Փոքր ադմին</div>
                <div style="font-size:16px;font-weight:700;color:#86efac;margin-top:2px;">${subCount}</div>
              </div>
            </div>

            <div>${rowsHtml}</div>

            ${isMaster ? `
              <form id="v6-add-subadmin-form" style="display:grid;gap:11px;padding:16px;border-radius:16px;border:1px solid rgba(96,165,250,0.24);background:linear-gradient(145deg,rgba(30,41,59,0.65),rgba(15,23,42,0.78));">
                <strong style="font-size:14px;color:#f1f5f9;">+ Ավելացնել նոր Փոքր ադմին</strong>
                <input id="v6-subadmin-name" type="text" class="field-input" placeholder="Ադմինի անունը" required style="border-radius:11px;padding:10px 12px;background:rgba(2,6,23,0.55);border:1px solid rgba(148,163,184,0.25);color:#f8fafc;">
                <div style="position:relative;display:flex;align-items:center;">
                  <input id="v6-subadmin-pin" type="password" class="field-input" placeholder="PIN կոդ (առնվազն 4 նիշ)" minlength="4" required style="width:100%;border-radius:11px;padding:10px 38px 10px 12px;background:rgba(2,6,23,0.55);border:1px solid rgba(148,163,184,0.25);color:#f8fafc;">
                  <button type="button" id="v6-pin-eye-btn" title="Ցույց տալ / Թաքցնել PIN-ը" style="position:absolute;right:8px;background:none;border:none;color:#94a3b8;cursor:pointer;font-size:13px;padding:4px;">👁</button>
                </div>
                <button type="submit" class="button button-primary" style="border-radius:11px;padding:10px 16px;font-weight:600;box-shadow:0 8px 20px rgba(59,130,246,0.28);">Ստեղծել Փոքր ադմին</button>
              </form>
            ` : `<p style="font-size:13px;color:#cbd5e1;opacity:0.88;padding:12px 14px;border-radius:12px;background:rgba(30,41,59,0.45);border:1px solid rgba(148,163,184,0.16);">Փոքր ադմինը կարող է միայն դիտել ցանկը։ Նոր ադմին ավելացնելու կամ ջնջելու իրավունք ունի միայն Մայր ադմինը։</p>`}
          </div>
        </div>
      </div>
    `;
    root.classList.add("open");

    root.querySelectorAll("[data-close-modal]").forEach((el) => {
      el.addEventListener("click", () => {
        root.classList.remove("open");
        root.innerHTML = "";
      });
    });

    root.querySelectorAll("[data-delete-admin-v6]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!isMaster) return;
        const targetId = btn.getAttribute("data-delete-admin-v6");
        const nextList = accs.filter((x) => x.id !== targetId);
        if (typeof writeLocalAccountsV6 === "function") writeLocalAccountsV6(nextList);
        try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(nextList)); } catch (_) {}
        if (typeof syncAdminsMetaToState === "function") syncAdminsMetaToState();
        if (typeof syncAccountsAndStateNowV6 === "function") syncAccountsAndStateNowV6();
        openManageAdminsModalV6();
      });
    });

    const eyeBtn = root.querySelector("#v6-pin-eye-btn");
    const pinEl = root.querySelector("#v6-subadmin-pin");
    if (eyeBtn && pinEl) {
      eyeBtn.addEventListener("click", () => {
        pinEl.type = pinEl.type === "password" ? "text" : "password";
      });
    }

    const form = root.querySelector("#v6-add-subadmin-form");
    if (form && isMaster) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nameInput = root.querySelector("#v6-subadmin-name");
        const pinInput = root.querySelector("#v6-subadmin-pin");
        const name = (nameInput && nameInput.value || "").trim();
        const pin = (pinInput && pinInput.value || "").trim();
        if (!name || pin.length < 4) return;
        const salt = typeof randomSalt === "function" ? randomSalt() : String(Date.now());
        const hash = typeof secureHash === "function" ? await secureHash(pin, salt) : pin;
        const newAcct = {
          id: "admin_" + Date.now().toString(36),
          name,
          role: "sub",
          salt,
          hash,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        const nextList = [...accs, newAcct];
        if (typeof writeLocalAccountsV6 === "function") writeLocalAccountsV6(nextList);
        try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(nextList)); } catch (_) {}
        if (typeof syncAdminsMetaToState === "function") syncAdminsMetaToState();
        if (typeof syncAccountsAndStateNowV6 === "function") await syncAccountsAndStateNowV6();
        openManageAdminsModalV6();
      });
    }
  }

  function ensureManageAdminsButton() {
    if (!signedInAdmin) return;
    const foot = document.querySelector(".sidebar-foot");
    if (!foot || !foot.parentElement) return;
    let btn = document.getElementById("v6-manage-admins-btn");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "v6-manage-admins-btn";
      btn.type = "button";
      btn.className = "nav-item";
      btn.style.margin = "0 12px 8px";
      btn.innerHTML = `<span>👥</span><span>Ադմինների վահանակ</span>`;
      btn.addEventListener("click", openManageAdminsModalV6);
      foot.parentElement.insertBefore(btn, foot);
    }
    btn.style.display = "";

    const topActions = document.querySelector(".topbar-actions");
    if (topActions && !document.getElementById("v6-manage-admins-topbar-btn")) {
      const topBtn = document.createElement("button");
      topBtn.id = "v6-manage-admins-topbar-btn";
      topBtn.type = "button";
      topBtn.className = "button button-secondary small-button";
      topBtn.textContent = "Ադմիններ";
      topBtn.addEventListener("click", openManageAdminsModalV6);
      topActions.insertBefore(topBtn, topActions.firstChild);
    }
  }

  function syncAdminsMetaToState() {
    if (!state) return;
    state.admins = readRawAccounts().map((a) => ({
      id: a.id,
      name: a.name,
      role: a.role,
      roleLabel: roleLabel(a.role),
      createdAt: a.createdAt || "",
      updatedAt: a.updatedAt || new Date().toISOString(),
    }));
  }

  async function runFullSiteRestart() {
    try {
      if (typeof signedInAdmin !== "undefined") {
        try { signedInAdmin = null; } catch (_) {}
      }
      if (typeof window !== "undefined") {
        try { window.signedInAdmin = null; } catch (_) {}
      }
      try { localStorage.clear(); } catch (_) {}
      try { sessionStorage.clear(); } catch (_) {}
      if (typeof indexedDB !== "undefined" && typeof indexedDB.databases === "function") {
        try {
          const dbs = await indexedDB.databases();
          for (const db of dbs) {
            if (db && db.name) {
              try { indexedDB.deleteDatabase(db.name); } catch (_) {}
            }
          }
        } catch (_) {}
      }
      if (typeof caches !== "undefined" && typeof caches.keys === "function") {
        try {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        } catch (_) {}
      }
      if (typeof writeLocalAccountsV6 === "function") {
        try { writeLocalAccountsV6([]); } catch (_) {}
      }
      if (typeof state !== "undefined" && state) {
        try {
          if (Array.isArray(state.admins)) state.admins = [];
          if (Array.isArray(state.accounts)) state.accounts = [];
          if ("signedInAdmin" in state) state.signedInAdmin = null;
          if ("currentAdmin" in state) state.currentAdmin = null;
        } catch (_) {}
      }
      if (typeof syncAccountsAndStateNowV6 === "function") {
        try { await syncAccountsAndStateNowV6(); } catch (_) {}
      }
    } finally {
      const url = new URL(window.location.href);
      url.searchParams.set("_restart", String(Date.now()));
      window.location.replace(url.toString());
    }
  }

  function authScreen() {
    document.body.classList.add("auth-locked");
    document.body.classList.remove("is-operator-admin");
    clearTimeout(syncTimer);
    syncDirty = false;
    signedInAdmin = null;
    state = null;
    STORAGE_KEY = null;
    const accounts = getAccounts();
    authRoot.classList.remove("hidden");
    authRoot.innerHTML = `<div class="auth-card"><div class="auth-logo">◆ <b>HAKK <span>GROUP</span></b></div><div class="auth-eyebrow">ՄԱՅՐ ԱԴՄԻՆ ԵՎ ՓՈՔՐ ԱԴՄԻՆՆԵՐ</div><h1>${accounts ? "Մուտք համակարգ" : "Ստեղծել Մայր ադմին"}</h1><p>${accounts ? "Ընտրեք ձեր հաշիվը և մուտքագրեք ձեր անձնական կոդը։" : "Սկզբում ստեղծվում է Մայր ադմինը (լիարժեք իրավունքներով), որից հետո կարող եք ավելացնել փոքր ադմիններ։"}</p><form id="auth-form" autocomplete="off">${accounts ? `<label class="auth-label" for="auth-account">Ընտրեք հաշիվը</label><select id="auth-account" class="auth-input">${accounts.map((a) => `<option value="${esc(a.id)}">${esc(a.name)} · ${a.role === "master" ? "Մայր ադմին" : "Փոքր ադմին"}</option>`).join("")}</select><label class="auth-label" for="auth-pin">Մուտքի կոդ</label><input id="auth-pin" class="auth-input" type="password" inputmode="numeric" minlength="6" maxlength="32" placeholder="Մուտքագրեք ձեր կոդը" required autocomplete="off">` : `<div class="auth-setup-group"><span class="auth-account-number">Մայր ադմին (Լիարժեք կառավարում)</span><label class="auth-label" for="auth-master-name">Անուն</label><input id="auth-master-name" class="auth-input" maxlength="60" value="Մայր ադմին" required><label class="auth-label" for="auth-master-pin">Անձնական կոդ (առնվազն 6 նիշ)</label><input id="auth-master-pin" class="auth-input" type="password" inputmode="numeric" minlength="6" maxlength="32" pattern="[0-9]{6,32}" placeholder="Միայն թվեր" required autocomplete="new-password"></div><div id="setup-juniors-list"></div><button type="button" id="add-setup-junior-btn" class="button button-secondary" style="width:100%;margin-bottom:12px">+ Ավելացնել փոքր ադմին (ըստ ցանկության)</button>`}<p id="auth-error" class="auth-error" role="alert" hidden></p><button class="auth-submit" type="submit">${accounts ? "Մուտք գործել" : "Ստեղծել Մայր ադմին"}</button></form><div class="auth-foot">Մայր ադմինը կարող է հետո ավելացնել կամ հեռացնել փոքր ադմիններին։</div></div>`;

    if (!accounts) {
      let juniorCounter = 0;
      $("add-setup-junior-btn")?.addEventListener("click", () => {
        juniorCounter += 1;
        $("setup-juniors-list").insertAdjacentHTML(
          "beforeend",
          setupJuniorRowMarkup(juniorCounter),
        );
      });
      $("setup-juniors-list")?.addEventListener("click", (ev) => {
        const rm = ev.target.closest("[data-remove-junior-row]");
        if (!rm) return;
        rm.closest(".auth-setup-group")?.remove();
      });
    }

    $("auth-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const button = e.target.querySelector("button[type=submit]");
      button.disabled = true;
      authMessage("");
      try {
        if (!accounts) {
          const masterName = $("auth-master-name").value.trim();
          const masterPin = $("auth-master-pin").value;
          const juniorGroups = [
            ...$("setup-juniors-list").querySelectorAll(".auth-setup-group"),
          ];
          const juniorNames = juniorGroups.map((g) =>
            g.querySelector(".auth-junior-name").value.trim(),
          );
          const juniorPins = juniorGroups.map(
            (g) => g.querySelector(".auth-junior-pin").value,
          );

          const allNames = [masterName, ...juniorNames];
          const allPins = [masterPin, ...juniorPins];

          if (allNames.some((n) => n.length < 2))
            throw Error("Նշեք բոլոր ադմինների անունները (առնվազն 2 նիշ)։");
          if (!allPins.every((v) => /^\d{6,32}$/.test(v)))
            throw Error("Բոլոր կոդերը պետք է ունենան 6–32 թվանշան։");
          if (new Set(allPins).size !== allPins.length)
            throw Error("Բոլոր ադմինների կոդերը պետք է տարբեր լինեն։");

          const now = new Date().toISOString();
          const masterSalt = randomSalt();
          const rows = [
            {
              id: "admin1",
              name: masterName,
              role: "master",
              salt: masterSalt,
              hash: await secureHash(masterPin, masterSalt),
              createdAt: now,
              updatedAt: now,
            },
          ];

          for (let i = 0; i < juniorGroups.length; i++) {
            const salt = randomSalt();
            rows.push({
              id: `admin${i + 2}`,
              name: juniorNames[i],
              role: "operator",
              salt,
              hash: await secureHash(juniorPins[i], salt),
              createdAt: now,
              updatedAt: now,
            });
          }

          const old = localStorage.getItem("buildmart_pos_v1");
          if (old && !localStorage.getItem(adminStorageKey("admin1")))
            localStorage.setItem(adminStorageKey("admin1"), old);
          localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(rows));
          authScreen();
          authMessage("Հաշիվները ստեղծված են։ Ընտրեք հաշիվը և մուտք գործեք։");
        } else {
          const acct = accounts.find((a) => a.id === $("auth-account").value);
          const answer = await secureHash($("auth-pin").value, acct.salt);
          if (answer !== acct.hash) throw Error("Մուտքի կոդը սխալ է։");
          signedInAdmin = acct;
          STORAGE_KEY = adminStorageKey(acct.id);
          await pullFromCloud({ forceApply: true });
          state = loadState();
          syncAdminsMetaToState();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          authRoot.classList.add("hidden");
          document.body.classList.remove("auth-locked");
          const displayLabel = `${acct.name} (${acct.role === "master" ? "Մայր ադմին" : "Փոքր ադմին"})`;
          $("sidebar-admin-name").textContent = displayLabel;
          $("topbar-admin-name").textContent = displayLabel;
          ensureManageAdminsButton();
          ui.view = "pos";
          ui.posStage = "choose";
          ui.clientQuery = "";
          ui.productQuery = "";
          ui.category = "all";
          renderAll();
          scheduleSheetsSync();
          toast(`Բարի վերադարձ, ${acct.name}։`);
        }
      } catch (err) {
        authMessage(err.message || "Մուտքը չհաջողվեց։");
      } finally {
        button.disabled = false;
      }
    });
  }
  $("logout-admin").addEventListener("click", () => {
    closeModal();
    authScreen();
  });
  authScreen();


  let cloudPullInFlight = null;

  function mergeAccountsList(localList, remoteList) {
    const map = new Map();
    for (const acc of (Array.isArray(localList) ? localList : [])) {
      if (acc && acc.id) map.set(acc.id, acc);
    }
    for (const acc of (Array.isArray(remoteList) ? remoteList : [])) {
      if (!acc || !acc.id) continue;
      const prev = map.get(acc.id);
      if (!prev) {
        map.set(acc.id, acc);
      } else {
        const prevTime = Date.parse(prev.updatedAt || prev.createdAt || 0) || 0;
        const nextTime = Date.parse(acc.updatedAt || acc.createdAt || 0) || 0;
        if (nextTime >= prevTime) map.set(acc.id, { ...prev, ...acc });
      }
    }
    return Array.from(map.values());
  }

  async function pullFromCloud(options = {}) {
    const forceApply = Boolean(options.forceApply);
    if (cloudPullInFlight) return cloudPullInFlight;
    cloudPullInFlight = (async () => {
      try {
        const res = await fetch("/api/sheets/load", {
          method: "GET",
          cache: "no-store"
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (!data || !data.ok) return null;

        let changed = false;
        if (Array.isArray(data.accounts) && data.accounts.length > 0) {
          let currentAccounts = [];
          try { currentAccounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]"); } catch (_) {}
          const mergedAccounts = mergeAccountsList(currentAccounts, data.accounts);
          const serializedAccounts = JSON.stringify(mergedAccounts);
          if (serializedAccounts !== localStorage.getItem(ACCOUNTS_KEY)) {
            localStorage.setItem(ACCOUNTS_KEY, serializedAccounts);
            changed = true;
          }
        }

        const lastResetAt = localStorage.getItem("hak_group_pos_last_reset_at") || sessionStorage.getItem("hak_group_pos_just_reset") || "";
      const resetTs = lastResetAt ? Date.parse(lastResetAt) : 0;
      const remoteUpdatedAt = (data.state && (data.state.updatedAt || data.state.lastResetAt)) || data.updatedAt || "";
      const remoteTs = remoteUpdatedAt ? Date.parse(remoteUpdatedAt) : 0;
      if (resetTs && (!remoteTs || remoteTs <= resetTs)) {
        const wiped = typeof emptyState === "function" ? emptyState() : { version: 1, products: [], customers: [], orders: [], stockMovements: [], activities: [], admins: [], drafts: {}, activeCustomerId: null };
        wiped.updatedAt = lastResetAt;
        wiped.lastResetAt = lastResetAt;
        const wipedSerialized = JSON.stringify(wiped);
        try { localStorage.setItem(SHARED_DATA_KEY, wipedSerialized); } catch (_) {}
        try { localStorage.setItem(SHARED_STATE_KEY_V6, wipedSerialized); } catch (_) {}
        if (STORAGE_KEY) {
          try { localStorage.setItem(STORAGE_KEY, wipedSerialized); } catch (_) {}
        }
        if (typeof state !== "undefined") {
          state = wiped;
        }
        if (typeof syncAccountsAndStateNowV6 === "function") {
          try { await syncAccountsAndStateNowV6(); } catch (_) {}
        }
        return { ok: true, changed };
      }
      if (data.state && typeof data.state === "object") {
          const remoteNormalized = normalizeState(data.state);
          remoteNormalized.updatedAt = data.state.updatedAt || data.updatedAt || new Date().toISOString();

          let localState = null;
          try {
            const rawLocal = (STORAGE_KEY && localStorage.getItem(STORAGE_KEY)) || localStorage.getItem(SHARED_DATA_KEY);
            if (rawLocal) localState = JSON.parse(rawLocal);
          } catch (_) {}

          const remoteTime = Date.parse(remoteNormalized.updatedAt || 0) || 0;
          const localTime = Date.parse((localState && localState.updatedAt) || 0) || 0;

          const remoteProducts = Array.isArray(remoteNormalized.products) ? remoteNormalized.products : [];
          const localProducts = Array.isArray(localState && localState.products) ? localState.products : [];
          const remoteCustomers = Array.isArray(remoteNormalized.customers) ? remoteNormalized.customers : [];
          const localCustomers = Array.isArray(localState && localState.customers) ? localState.customers : [];
          const remoteOrders = Array.isArray(remoteNormalized.orders) ? remoteNormalized.orders : [];
          const localOrders = Array.isArray(localState && localState.orders) ? localState.orders : [];

          const hasDifferentCatalog =
            remoteProducts.length !== localProducts.length ||
            remoteCustomers.length !== localCustomers.length ||
            remoteOrders.length !== localOrders.length ||
            JSON.stringify(remoteProducts.map((p) => p.id)) !== JSON.stringify(localProducts.map((p) => p.id));

          const effectiveResetTs = Math.max(
        resetTs || 0,
        localState && localState.lastResetAt ? Date.parse(localState.lastResetAt) || 0 : 0
      );
      const isStaleComparedToReset = Boolean(effectiveResetTs && remoteTime <= effectiveResetTs);
      if (!isStaleComparedToReset && (forceApply || !localState || remoteTime >= localTime || hasDifferentCatalog)) {
            const serializedRemote = JSON.stringify(remoteNormalized);
            try { localStorage.setItem(SHARED_DATA_KEY, serializedRemote); } catch (_) {}
            if (STORAGE_KEY) {
              try { localStorage.setItem(STORAGE_KEY, serializedRemote); } catch (_) {}
            }
            if (!state || serializedRemote !== JSON.stringify(state)) {
              state = remoteNormalized;
              changed = true;
            }
          }
        }

        if (changed && signedInAdmin) {
          try { if (typeof renderAll === "function") renderAll(); } catch (_) {}
          const activeNav = document.querySelector(".nav-item.active, [data-view].active, .sidebar button.active");
          if (activeNav && !activeNav.dataset.syncReclicking) {
            activeNav.dataset.syncReclicking = "1";
            try { activeNav.click(); } catch (_) {}
            setTimeout(() => { delete activeNav.dataset.syncReclicking; }, 300);
          }
        }
        return { ok: true, changed };
      } catch (_) {
        return null;
      } finally {
        cloudPullInFlight = null;
      }
    })();
    return cloudPullInFlight;
  }

  const origSyncToSheets = typeof syncToSheets === "function" ? syncToSheets : null;
  if (origSyncToSheets) {
    syncToSheets = async function patchedSyncToSheets() {
      let accountsSnapshot = [];
      try { accountsSnapshot = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]"); } catch (_) {}
      if (state && typeof state === "object") {
        state.updatedAt = new Date().toISOString();
        try { localStorage.setItem(SHARED_DATA_KEY, JSON.stringify(state)); } catch (_) {}
      }
      const origFetch = window.fetch.bind(window);
      window.fetch = async (input, init = {}) => {
        const url = typeof input === "string" ? input : (input && input.url) || "";
        if (url.includes("/api/sheets/sync") && init && typeof init.body === "string") {
          try {
            const parsed = JSON.parse(init.body);
            parsed.accounts = accountsSnapshot;
            parsed.state = state;
            init = { ...init, body: JSON.stringify(parsed) };
          } catch (_) {}
        }
        return origFetch(input, init);
      };
      try {
        return await origSyncToSheets();
      } finally {
        window.fetch = origFetch;
      }
    };
  }

  const origAuthScreen = typeof authScreen === "function" ? authScreen : null;
  if (origAuthScreen) {
    authScreen = function patchedAuthScreen() {
      origAuthScreen();
      pullFromCloud().then((res) => {
        if (res && res.changed) {
          origAuthScreen();
        }
      });
    };
  }

  window.addEventListener("focus", () => {
    pullFromCloud();
  });
  setInterval(() => {
    if (document.visibilityState === "visible") {
      pullFromCloud();
    }
  }, 8000);


  // DIRECT_SHARED_DB_SYNC_V3
  function persistSharedSnapshotNow() {
    if (!state || typeof state !== "object") return;
    state.updatedAt = new Date().toISOString();
    const serialized = JSON.stringify(state);
    try { localStorage.setItem(SHARED_DATA_KEY, serialized); } catch (_) {}
    if (STORAGE_KEY) {
      try { localStorage.setItem(STORAGE_KEY, serialized); } catch (_) {}
    }
    if (typeof syncToSheets === "function") {
      Promise.resolve(syncToSheets()).catch(() => {});
    } else if (typeof scheduleSheetsSync === "function") {
      scheduleSheetsSync();
    }
  }

  // Wrap common state-saving & UI render entry points so changes always sync & render
  const _origSave = typeof saveState === "function" ? saveState : null;
  if (_origSave) {
    saveState = function wrappedSaveState(...args) {
      const res = _origSave.apply(this, args);
      persistSharedSnapshotNow();
      return res;
    };
  }

  // Pull cloud state shortly after page load and whenever tab becomes visible
  setTimeout(() => {
    if (typeof pullFromCloud === "function") {
      pullFromCloud({ forceApply: true });
    }
  }, 600);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && typeof pullFromCloud === "function") {
      pullFromCloud({ forceApply: true });
    }
  });


  // FORCE_SYNC_EVERY_CHANGE_V4
  function triggerImmediateCloudPush() {
    if (!state || typeof state !== "object") return;
    state.updatedAt = new Date().toISOString();
    try { localStorage.setItem(SHARED_DATA_KEY, JSON.stringify(state)); } catch (_) {}
    if (STORAGE_KEY) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
    }
    if (typeof syncDirty !== "undefined") {
      syncDirty = true;
    }
    if (typeof syncToSheets === "function") {
      Promise.resolve(syncToSheets()).catch(() => {});
    }
  }

  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest("button, [role=button]") : null;
    if (!btn) return;
    const label = (btn.textContent || "").trim();
    if (/Պահպանել|Ավելացնել|Ձևակերպել|Հաստատել|Ջնջել/i.test(label)) {
      setTimeout(() => {
        triggerImmediateCloudPush();
      }, 450);
    }
  }, true);

  document.addEventListener("submit", () => {
    setTimeout(() => {
      triggerImmediateCloudPush();
    }, 450);
  }, true);


  // FORCE_UI_REFRESH_ON_PULL_V5
  window.forcePullCloud = async function () {
    if (typeof pullFromCloud === "function") {
      const r = await pullFromCloud({ forceApply: true });
      try {
        if (typeof renderAll === "function") renderAll();
      } catch (_) {}
      const activeNav = document.querySelector(".nav-item.active, [data-view].active, .sidebar button.active");
      if (activeNav) {
        try { activeNav.click(); } catch (_) {}
      }
      return r;
    }
    return null;
  };


  // UNIFIED_ACCOUNTS_AND_STATE_V6
  const SHARED_STATE_KEY_V6 = typeof SHARED_DATA_KEY !== "undefined" ? SHARED_DATA_KEY : "hak_group_pos_shared_state_v1";
  const ACCOUNTS_KEY_V6 = typeof ACCOUNTS_KEY !== "undefined" ? ACCOUNTS_KEY : "hak_group_pos_accounts_v1";

  function readLocalAccountsV6() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY_V6);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function writeLocalAccountsV6(list) {
    try {
      localStorage.setItem(ACCOUNTS_KEY_V6, JSON.stringify(Array.isArray(list) ? list : []));
    } catch (_) {}
  }

  function hasMasterAdminV6(list) {
    return (Array.isArray(list) ? list : []).some((a) => a && (a.role === "master" || a.isMaster === true));
  }

  function enforceSingleMasterAdminUI() {
    const accs = readLocalAccountsV6();
    if (!hasMasterAdminV6(accs)) return;
    document.querySelectorAll("button, [role=button], a, label, option").forEach((el) => {
      const txt = (el.textContent || "").trim();
      if (/Մայր ադմին/i.test(txt) && /գրանց|ստեղծ|նոր|add|create/i.test(txt)) {
        el.disabled = true;
        el.style.opacity = "0.5";
        el.style.pointerEvents = "none";
      }
    });
  }

  async function syncAccountsAndStateNowV6() {
    const accs = readLocalAccountsV6();
    const payload = {
      adminId: (typeof signedInAdmin !== "undefined" && signedInAdmin && signedInAdmin.id) || "shared",
      accounts: accs,
      state: typeof state !== "undefined" && state && typeof state === "object" ? state : undefined
    };
    try {
      const r = await fetch("/api/sheets/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      await r.json().catch(() => ({}));
    } catch (_) {}
  }

  async function hydrateFromCloudBeforeRenderV6() {
    try {
      const res = await fetch("/api/sheets/load", { cache: "no-store" });
      if (!res.ok) return false;
      const data = await res.json();
      if (!data || !data.ok) return false;

      let changed = false;
      if (Array.isArray(data.accounts) && data.accounts.length > 0) {
        const currentAccs = readLocalAccountsV6();
        const mergedAccs = typeof mergeAccountsList === "function"
          ? mergeAccountsList(currentAccs, data.accounts)
          : data.accounts;
        if (JSON.stringify(mergedAccs) !== JSON.stringify(currentAccs)) {
          writeLocalAccountsV6(mergedAccs);
          changed = true;
        }
      }

      const lastResetAt = localStorage.getItem("hak_group_pos_last_reset_at") || sessionStorage.getItem("hak_group_pos_just_reset") || (typeof state !== "undefined" && state && state.lastResetAt) || "";
      const resetTs = lastResetAt ? Date.parse(lastResetAt) : 0;
      const remoteUpdatedAt = (data.state && (data.state.updatedAt || data.state.lastResetAt)) || data.updatedAt || "";
      const remoteTs = remoteUpdatedAt ? Date.parse(remoteUpdatedAt) : 0;
      if (resetTs && (!remoteTs || remoteTs <= resetTs)) {
        enforceSingleMasterAdminUI();
        return changed;
      }
      if (data.state && typeof data.state === "object") {
        const norm = typeof normalizeState === "function" ? normalizeState(data.state) : data.state;
        norm.updatedAt = data.state.updatedAt || data.updatedAt || new Date().toISOString();
        const serialized = JSON.stringify(norm);
        try { localStorage.setItem(SHARED_STATE_KEY_V6, serialized); } catch (_) {}
        if (typeof STORAGE_KEY !== "undefined" && STORAGE_KEY) {
          try { localStorage.setItem(STORAGE_KEY, serialized); } catch (_) {}
        }
        if (typeof state !== "undefined") {
          const prevStr = JSON.stringify(state || {});
          if (prevStr !== serialized) {
            state = norm;
            changed = true;
          }
        }
      }

      enforceSingleMasterAdminUI();
      return changed;
    } catch (_) {
      return false;
    }
  }

  setTimeout(async () => {
    const changed = await hydrateFromCloudBeforeRenderV6();
    if (changed) {
      try { if (typeof authScreen === "function" && (!document.body.classList.contains("auth-locked") === false)) authScreen(); } catch (_) {}
      try { if (typeof signedInAdmin !== "undefined" && signedInAdmin && typeof renderAll === "function") renderAll(); } catch (_) {}
    }
  }, 150);

  document.addEventListener("submit", () => {
    setTimeout(() => {
      enforceSingleMasterAdminUI();
      syncAccountsAndStateNowV6();
    }, 500);
  }, true);

  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest("button, [role=button]") : null;
    if (!btn) return;
    const label = (btn.textContent || "").trim();
    if (/Պահպանել|Ավելացնել|Գրանցել|Ստեղծել|Ձևակերպել|Հաստատել|Ջնջել/i.test(label)) {
      setTimeout(() => {
        enforceSingleMasterAdminUI();
        syncAccountsAndStateNowV6();
      }, 500);
    }
  }, true);


  function openManageAdminsModalV6() {
    const root = document.getElementById("modal-root");
    if (!root) return;
    const accs = typeof readLocalAccountsV6 === "function" ? readLocalAccountsV6() : [];
    const curAdmin = typeof signedInAdmin !== "undefined" ? signedInAdmin : null;
    const isMaster = Boolean(curAdmin && curAdmin.role === "master");

    const rowsHtml = accs.length
      ? accs.map((a) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border:1px solid rgba(255,255,255,0.12);border-radius:10px;margin-bottom:8px;">
            <div>
              <strong>${a.name || a.id}</strong>
              <div style="font-size:12px;opacity:0.75;">${a.role === "master" ? "Մայր ադմին" : "Փոքր ադմին"} · ID: ${a.id}</div>
            </div>
            ${isMaster && a.role !== "master" ? `<button type="button" class="button button-secondary small-button" data-del-admin-v6="${a.id}">Ջնջել</button>` : ""}
          </div>
        `).join("")
      : "<p>Ադմինների հաշիվներ չեն գտնվել։</p>";

    root.innerHTML = `
      <div class="modal-backdrop" data-close-admins-v6="1">
        <div class="modal-card" onclick="event.stopPropagation()" style="max-width:520px;width:100%;">
          <div class="modal-header">
            <h3>Ադմինների կառավարման վահանակ</h3>
            <button type="button" class="icon-button" data-close-admins-v6="1" aria-label="Փակել">✕</button>
          </div>
          <div class="modal-body">
            <div style="margin-bottom:14px;">${rowsHtml}</div>
            ${isMaster ? `
              <form id="v6-add-subadmin-form" style="display:grid;gap:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.12);">
                <strong>Ավելացնել նոր Փոքր ադմին</strong>
                <input id="v6-subadmin-name" type="text" class="field-input" placeholder="Ադմինի անունը" required>
                <input id="v6-subadmin-pin" type="password" class="field-input" placeholder="PIN կոդ (առնվազն 4 նիշ)" minlength="4" required>
                <button type="submit" class="button button-primary">Ստեղծել Փոքր ադմին</button>
              </form>
            ` : `<p style="font-size:13px;opacity:0.8;">Փոքր ադմինը կարող է միայն դիտել ցանկը։ Նոր ադմին ավելացնելու կամ ջնջելու իրավունք ունի միայն Մայր ադմինը։</p>`}
          </div>
        </div>
      </div>
    `;
    root.classList.add("open");

    root.querySelectorAll("[data-close-admins-v6]").forEach((el) => {
      el.addEventListener("click", () => {
        root.classList.remove("open");
        root.innerHTML = "";
      });
    });

    root.querySelectorAll("[data-del-admin-v6]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!isMaster) return;
        const targetId = btn.getAttribute("data-del-admin-v6");
        const nextList = accs.filter((x) => x.id !== targetId);
        if (typeof writeLocalAccountsV6 === "function") writeLocalAccountsV6(nextList);
        if (typeof ACCOUNTS_KEY !== "undefined") {
          try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(nextList)); } catch (_) {}
        }
        if (typeof syncAccountsAndStateNowV6 === "function") syncAccountsAndStateNowV6();
        openManageAdminsModalV6();
      });
    });

    const form = root.querySelector("#v6-add-subadmin-form");
    if (form && isMaster) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nameEl = root.querySelector("#v6-subadmin-name");
        const pinEl = root.querySelector("#v6-subadmin-pin");
        const name = (nameEl && nameEl.value || "").trim();
        const pin = (pinEl && pinEl.value || "").trim();
        if (!name || pin.length < 4) return;
        const salt = typeof randomSalt === "function" ? randomSalt() : String(Date.now());
        const hash = typeof secureHash === "function" ? await secureHash(pin, salt) : pin;
        const newAcct = {
          id: "admin_" + Date.now().toString(36),
          name,
          role: "sub",
          salt,
          hash,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        const nextList = [...accs, newAcct];
        if (typeof writeLocalAccountsV6 === "function") writeLocalAccountsV6(nextList);
        if (typeof ACCOUNTS_KEY !== "undefined") {
          try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(nextList)); } catch (_) {}
        }
        if (typeof syncAccountsAndStateNowV6 === "function") await syncAccountsAndStateNowV6();
        openManageAdminsModalV6();
      });
    }
  }

  function ensureManageAdminsButtonV6() {
    const foot = document.querySelector(".sidebar-foot");
    if (!foot || !foot.parentElement) return;
    let btn = document.getElementById("v6-manage-admins-btn");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "v6-manage-admins-btn";
      btn.type = "button";
      btn.className = "nav-item";
      btn.style.margin = "0 12px 8px";
      btn.innerHTML = `<span>👥</span><span>Ադմինների վահանակ</span>`;
      btn.addEventListener("click", openManageAdminsModalV6);
      foot.parentElement.insertBefore(btn, foot);
    }
    btn.style.display = "";
  }

  setInterval(() => {
    ensureManageAdminsButtonV6();
  }, 500);


  function triggerLogoutV6() {
    const root = document.getElementById("modal-root");
    if (root) {
      root.classList.remove("open");
      root.innerHTML = "";
    }
    if (typeof closeModal === "function") {
      try { closeModal(); } catch (_) {}
    }
    if (typeof authScreen === "function") {
      try { authScreen(); } catch (_) {}
    }
    const authRoot = document.getElementById("auth-root");
    if (authRoot) authRoot.classList.remove("hidden");
    document.body.classList.add("auth-locked");
  }

  function openManageAdminsModalV6() {
    const root = typeof $ === "function" ? $("modal-root") : document.getElementById("modal-root");
    if (!root) return;
    const accs = typeof readLocalAccountsV6 === "function" ? readLocalAccountsV6() : [];
    const isMaster = Boolean(typeof signedInAdmin !== "undefined" && signedInAdmin && signedInAdmin.role === "master");
    const masterCount = accs.filter((x) => x && x.role === "master").length;
    const subCount = accs.filter((x) => x && x.role !== "master").length;

    const esc = (v) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const rowsHtml = accs.length
      ? accs.map((a) => {
          const isRowMaster = a.role === "master";
          const label = esc(a.name || a.id || "Ադմին");
          const initial = esc(String(a.name || a.id || "Ա").trim().charAt(0).toUpperCase());
          return (
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 15px;border-radius:15px;border:1px solid ' +
            (isRowMaster ? "rgba(251,191,36,0.32)" : "rgba(148,163,184,0.18)") +
            ";background:" +
            (isRowMaster ? "linear-gradient(135deg,rgba(245,158,11,0.12),rgba(15,23,42,0.78))" : "rgba(15,23,42,0.58)") +
            ';margin-bottom:10px;box-shadow:0 8px 24px rgba(0,0,0,0.22);">' +
              '<div style="display:flex;align-items:center;gap:13px;min-width:0;">' +
                '<div style="width:42px;height:42px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;flex-shrink:0;' +
                (isRowMaster ? "background:linear-gradient(135deg,rgba(251,191,36,0.3),rgba(217,119,6,0.2));color:#fde68a;border:1px solid rgba(251,191,36,0.4);" : "background:linear-gradient(135deg,rgba(56,189,248,0.25),rgba(99,102,241,0.22));color:#bae6fd;border:1px solid rgba(125,211,252,0.32);") +
                '">' + initial + "</div>" +
                '<div style="min-width:0;">' +
                  '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                    '<strong style="font-size:14.5px;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + label + "</strong>" +
                    '<span style="font-size:11px;font-weight:700;padding:2px 9px;border-radius:999px;' +
                    (isRowMaster ? "background:rgba(251,191,36,0.18);color:#fcd34d;border:1px solid rgba(251,191,36,0.32);" : "background:rgba(34,197,94,0.15);color:#86efac;border:1px solid rgba(34,197,94,0.28);") +
                    '">' + (isRowMaster ? "★ Մայր ադմին" : "● Փոքր ադմին") + "</span>" +
                  "</div>" +
                  '<div style="font-size:12px;color:#94a3b8;margin-top:3px;">' +
                    (isRowMaster ? "Համակարգի լիարժեք կառավարում" : "Աշխատանքային POS հաշիվ") + " · ID: " + esc(a.id) +
                  "</div>" +
                "</div>" +
              "</div>" +
              (isMaster && !isRowMaster
                ? '<button type="button" class="button button-secondary small-button" data-delete-admin-v6="' + esc(a.id) + '" style="border-radius:11px;padding:7px 12px;border-color:rgba(248,113,113,0.42);color:#fca5a5;background:rgba(127,29,29,0.28);font-weight:600;flex-shrink:0;">Ջնջել</button>'
                : "") +
            "</div>"
          );
        }).join("")
      : '<div style="padding:18px;border-radius:14px;border:1px dashed rgba(148,163,184,0.25);background:rgba(15,23,42,0.45);color:#94a3b8;text-align:center;">Ադմինների հաշիվներ չեն գտնվել։</div>';

    const adminControlsHtml = isMaster
      ? '<form id="v6-add-subadmin-form" style="display:grid;gap:11px;padding:16px;border-radius:16px;border:1px solid rgba(96,165,250,0.24);background:linear-gradient(145deg,rgba(30,41,59,0.65),rgba(15,23,42,0.78));">' +
          '<strong style="font-size:14px;color:#f1f5f9;">+ Ավելացնել նոր Փոքր ադմին</strong>' +
          '<input id="v6-subadmin-name" type="text" class="field-input" placeholder="Ադմինի անունը" required style="border-radius:11px;padding:10px 12px;background:rgba(2,6,23,0.55);border:1px solid rgba(148,163,184,0.25);color:#f8fafc;">' +
          '<div style="position:relative;display:flex;align-items:center;">' +
            '<input id="v6-subadmin-pin" type="password" class="field-input" placeholder="PIN կոդ (առնվազն 4 նիշ)" minlength="4" required style="width:100%;border-radius:11px;padding:10px 38px 10px 12px;background:rgba(2,6,23,0.55);border:1px solid rgba(148,163,184,0.25);color:#f8fafc;">' +
            '<button type="button" id="v6-pin-eye-btn" title="Ցույց տալ / Թաքցնել PIN-ը" style="position:absolute;right:8px;background:none;border:none;color:#94a3b8;cursor:pointer;font-size:13px;padding:4px;">👁</button>' +
          "</div>" +
          '<button type="submit" class="button button-primary" style="border-radius:11px;padding:10px 16px;font-weight:600;box-shadow:0 8px 20px rgba(59,130,246,0.28);">Ստեղծել Փոքր ադմին</button>' +
        "</form>" +
        '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:15px 16px;border-radius:16px;border:1px solid rgba(248,113,113,0.34);background:linear-gradient(135deg,rgba(127,29,29,0.25),rgba(15,23,42,0.78));">' +
          '<div style="max-width:350px;">' +
            '<div style="font-weight:700;color:#fca5a5;font-size:14px;">⚠️ Լիարժեք ռեստարտ</div>' +
            '<div style="font-size:12px;color:#cbd5e1;opacity:0.86;margin-top:3px;line-height:1.4;">Մաքրում է տեղական և ամպային տվյալները և համակարգը սկսում մաքուր վիճակից։</div>' +
          "</div>" +
          '<button type="button" id="v6-panel-full-restart-btn" class="button button-secondary small-button" style="border-radius:11px;padding:9px 14px;border-color:rgba(248,113,113,0.5);color:#fecaca;background:rgba(153,27,27,0.35);font-weight:700;cursor:pointer;">Կատարել ռեստարտ</button>' +
        "</div>"
      : '<p style="font-size:13px;color:#cbd5e1;opacity:0.88;padding:12px 14px;border-radius:12px;background:rgba(30,41,59,0.45);border:1px solid rgba(148,163,184,0.16);">Փոքր ադմինը կարող է միայն դիտել ցանկը։ Նոր ադմին ավելացնելու, ջնջելու կամ ռեստարտի իրավունք ունի միայն Մայր ադմինը։</p>';

    root.innerHTML =
      '<div class="modal-backdrop" data-close-modal="1" style="backdrop-filter:blur(10px);background:rgba(2,6,23,0.72);padding:16px;">' +
        '<div class="modal-card" onclick="event.stopPropagation()" style="max-width:580px;width:100%;border-radius:22px;border:1px solid rgba(148,163,184,0.24);background:linear-gradient(180deg,rgba(15,23,42,0.98) 0%,rgba(9,13,26,0.99) 100%);box-shadow:0 30px 80px rgba(0,0,0,0.65),0 0 0 1px rgba(255,255,255,0.05) inset;overflow:hidden;color:#f8fafc;">' +
          '<div class="modal-header" style="padding:19px 22px;border-bottom:1px solid rgba(148,163,184,0.15);background:radial-gradient(circle at top right,rgba(59,130,246,0.20),transparent 62%);display:flex;align-items:center;justify-content:space-between;gap:12px;">' +
            '<div style="display:flex;align-items:center;gap:12px;">' +
              '<div style="width:42px;height:42px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-size:19px;background:linear-gradient(135deg,rgba(59,130,246,0.28),rgba(99,102,241,0.24));border:1px solid rgba(129,140,248,0.36);box-shadow:0 8px 20px rgba(59,130,246,0.22);">🛡️</div>' +
              "<div>" +
                '<h3 style="margin:0;font-size:18px;font-weight:700;color:#f8fafc;">Ադմինների կառավարման վահանակ</h3>' +
                '<div style="font-size:12px;color:#94a3b8;margin-top:2px;">Հաշիվների կառավարում, մուտքի իրավունքներ և ռեստարտ</div>' +
              "</div>" +
            "</div>" +
            '<button type="button" class="icon-button" data-close-modal="1" aria-label="Փակել" style="width:36px;height:36px;border-radius:11px;background:rgba(148,163,184,0.12);border:1px solid rgba(148,163,184,0.2);color:#e2e8f0;">✕</button>' +
          "</div>" +
          '<div class="modal-body" style="padding:20px 22px;display:grid;gap:16px;max-height:78vh;overflow-y:auto;">' +
            '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;">' +
              '<div style="padding:11px 13px;border-radius:13px;background:rgba(30,41,59,0.5);border:1px solid rgba(148,163,184,0.15);">' +
                '<div style="font-size:11px;color:#94a3b8;">Ընդամենը</div>' +
                '<div style="font-size:16px;font-weight:700;color:#93c5fd;margin-top:2px;">' + accs.length + "</div>" +
              "</div>" +
              '<div style="padding:11px 13px;border-radius:13px;background:rgba(30,41,59,0.5);border:1px solid rgba(148,163,184,0.15);">' +
                '<div style="font-size:11px;color:#94a3b8;">Մայր ադմին</div>' +
                '<div style="font-size:16px;font-weight:700;color:#fde68a;margin-top:2px;">' + masterCount + "</div>" +
              "</div>" +
              '<div style="padding:11px 13px;border-radius:13px;background:rgba(30,41,59,0.5);border:1px solid rgba(148,163,184,0.15);">' +
                '<div style="font-size:11px;color:#94a3b8;">Փոքր ադմին</div>' +
                '<div style="font-size:16px;font-weight:700;color:#86efac;margin-top:2px;">' + subCount + "</div>" +
              "</div>" +
            "</div>" +
            "<div>" + rowsHtml + "</div>" +
            adminControlsHtml +
          "</div>" +
        "</div>" +
      "</div>";

    root.classList.add("open");

    root.querySelectorAll("[data-close-modal]").forEach((el) => {
      el.addEventListener("click", () => {
        root.classList.remove("open");
        root.innerHTML = "";
      });
    });

    root.querySelectorAll("[data-delete-admin-v6]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!isMaster) return;
        const targetId = btn.getAttribute("data-delete-admin-v6");
        const currentList = typeof readLocalAccountsV6 === "function" ? readLocalAccountsV6() : accs;
        const nextList = currentList.filter((x) => x && x.id !== targetId);
        if (typeof writeLocalAccountsV6 === "function") writeLocalAccountsV6(nextList);
        if (typeof ACCOUNTS_KEY !== "undefined") {
          try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(nextList)); } catch (_) {}
        }
        if (typeof state !== "undefined" && state && Array.isArray(state.admins)) {
          state.admins = nextList.slice();
        }
        if (typeof syncAdminsMetaToState === "function") syncAdminsMetaToState();
        if (typeof syncAccountsAndStateNowV6 === "function") {
          try { await syncAccountsAndStateNowV6(); } catch (_) {}
        }
        if (typeof saveState === "function") {
          try { saveState(); } catch (_) {}
        }
        openManageAdminsModalV6();
      });
    });

    const eyeBtn = root.querySelector("#v6-pin-eye-btn");
    const pinEl = root.querySelector("#v6-subadmin-pin");
    if (eyeBtn && pinEl) {
      eyeBtn.addEventListener("click", () => {
        pinEl.type = pinEl.type === "password" ? "text" : "password";
      });
    }

    const form = root.querySelector("#v6-add-subadmin-form");
    if (form && isMaster) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nameInput = root.querySelector("#v6-subadmin-name");
        const pinInput = root.querySelector("#v6-subadmin-pin");
        const name = ((nameInput && nameInput.value) || "").trim();
        const pin = ((pinInput && pinInput.value) || "").trim();
        if (!name || pin.length < 4) return;
        const salt = typeof randomSalt === "function" ? randomSalt() : String(Date.now());
        const hash = typeof secureHash === "function" ? await secureHash(pin, salt) : pin;
        const newAcct = {
          id: "admin_" + Date.now().toString(36),
          name,
          role: "sub",
          salt,
          hash,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        const currentList = typeof readLocalAccountsV6 === "function" ? readLocalAccountsV6() : accs;
        const nextList = [...currentList, newAcct];
        if (typeof writeLocalAccountsV6 === "function") writeLocalAccountsV6(nextList);
        if (typeof ACCOUNTS_KEY !== "undefined") {
          try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(nextList)); } catch (_) {}
        }
        if (typeof state !== "undefined" && state && Array.isArray(state.admins)) {
          state.admins = nextList.slice();
        }
        if (typeof syncAdminsMetaToState === "function") syncAdminsMetaToState();
        if (typeof syncAccountsAndStateNowV6 === "function") {
          try { await syncAccountsAndStateNowV6(); } catch (_) {}
        }
        if (typeof saveState === "function") {
          try { saveState(); } catch (_) {}
        }
        openManageAdminsModalV6();
      });
    }

    const restartBtn = root.querySelector("#v6-panel-full-restart-btn");
    if (restartBtn && isMaster) {
      restartBtn.addEventListener("click", async () => {
        const ok = window.confirm("Ուշադրություն․ կատարվելու է համակարգի լիարժեք ռեստարտ և բոլոր տվյալների ու ադմինների մուտքերի ջնջում։ Շարունակե՞լ։");
        if (!ok) return;
        restartBtn.disabled = true;
        restartBtn.textContent = "Կատարվում է...";
        try { localStorage.clear(); } catch (_) {}
        try { sessionStorage.clear(); } catch (_) {}
        if (typeof signedInAdmin !== "undefined") {
          try { signedInAdmin = null; } catch (_) {}
        }
        if (typeof runFullSiteRestart === "function") {
          await runFullSiteRestart();
        } else {
          location.reload();
        }
      });
    }
  }

function applyAdminAndLogoutLayoutV6() {
    const styleId = "v6-admin-logout-clean-style";
    if (!document.getElementById(styleId)) {
      const st = document.createElement("style");
      st.id = styleId;
      st.textContent = `
        .sidebar-foot {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 12px !important;
          overflow: visible !important;
        }
        .sidebar-foot .profile-card,
        .sidebar-foot > div:first-child {
          min-width: 0;
          max-width: 100%;
        }
        .v6-sidebar-action-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          width: 100%;
          margin-top: 2px;
        }
        .v6-pretty-admin-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          width: 100%;
          min-width: 0;
          padding: 9px 10px;
          border-radius: 11px;
          border: 1px solid rgba(96, 165, 250, 0.36);
          background: linear-gradient(135deg, rgba(59, 130, 246, 0.24), rgba(99, 102, 241, 0.18));
          color: #e0f2fe;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: transform .15s ease, background .15s ease, border-color .15s ease;
          white-space: nowrap;
        }
        .v6-pretty-admin-btn:hover {
          transform: translateY(-1px);
          border-color: rgba(147, 197, 253, 0.58);
          background: linear-gradient(135deg, rgba(59, 130, 246, 0.35), rgba(99, 102, 241, 0.28));
        }
        .v6-pretty-logout-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          width: 100%;
          min-width: 0;
          padding: 9px 10px;
          border-radius: 11px;
          border: 1px solid rgba(248, 113, 113, 0.36);
          background: linear-gradient(135deg, rgba(239, 68, 68, 0.20), rgba(127, 29, 29, 0.28));
          color: #fecaca;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: transform .15s ease, background .15s ease, border-color .15s ease;
          white-space: nowrap;
        }
        .v6-pretty-logout-btn:hover {
          transform: translateY(-1px);
          border-color: rgba(252, 165, 165, 0.58);
          background: linear-gradient(135deg, rgba(239, 68, 68, 0.32), rgba(153, 27, 27, 0.38));
        }
      `;
      document.head.appendChild(st);
    }

    const sidebarFoot = document.querySelector(".sidebar-foot");
    const sidebar = document.querySelector(".sidebar") || document.querySelector("aside");
    const topbarActions = document.querySelector(".topbar-actions");
    const isSignedIn = Boolean(typeof signedInAdmin !== "undefined" && signedInAdmin);

    // Remove/hide old sidebar "Ադմինների վահանակ" nav item / button outside our action row
    if (sidebar) {
      sidebar.querySelectorAll("button, a, li, .nav-item, .sidebar-item").forEach((el) => {
        if (el.closest(".v6-sidebar-action-row")) return;
        const txt = (el.textContent || "").trim();
        if (txt === "Ադմինների վահանակ" || txt.includes("Ադմինների վահանակ")) {
          el.style.display = "none";
        }
      });
    }

    // Remove/hide old topbar "Ադմիններ" button
    if (topbarActions) {
      topbarActions.querySelectorAll("button, a").forEach((el) => {
        const txt = (el.textContent || "").trim();
        if (txt === "Ադմիններ" || txt.includes("Ադմինների վահանակ") || el.id === "v6-topbar-admins-btn") {
          el.style.display = "none";
        }
      });
    }

    if (sidebarFoot) {
      let row = sidebarFoot.querySelector(".v6-sidebar-action-row");
      if (!row) {
        row = document.createElement("div");
        row.className = "v6-sidebar-action-row";
        sidebarFoot.appendChild(row);
      }
      row.style.display = isSignedIn ? "grid" : "none";

      let adminBtn = row.querySelector("#v6-manage-admins-btn");
      if (!adminBtn) {
        adminBtn = document.createElement("button");
        adminBtn.type = "button";
        adminBtn.id = "v6-manage-admins-btn";
        adminBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (typeof openManageAdminsModalV6 === "function") openManageAdminsModalV6();
        });
        row.appendChild(adminBtn);
      }
      adminBtn.className = "v6-pretty-admin-btn";
      adminBtn.innerHTML = "<span>🛡️</span><span>Ադմիններ</span>";

      let logoutBtn = row.querySelector("#v6-sidebar-logout-btn");
      if (!logoutBtn) {
        logoutBtn = document.createElement("button");
        logoutBtn.type = "button";
        logoutBtn.id = "v6-sidebar-logout-btn";
        logoutBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const origLogout = document.getElementById("logout-admin");
          if (origLogout) {
            origLogout.click();
          } else if (typeof signOutAdmin === "function") {
            signOutAdmin();
          }
        });
        row.appendChild(logoutBtn);
      }
      logoutBtn.className = "v6-pretty-logout-btn";
      logoutBtn.innerHTML = "<span>↪</span><span>Դուրս գալ</span>";

      sidebarFoot.querySelectorAll("button, a").forEach((el) => {
        if (el.closest(".v6-sidebar-action-row")) return;
        const txt = (el.textContent || "").trim();
        if (txt.includes("Դուրս գալ") || txt.includes("Ադմինների") || el.id === "logout-admin") {
          el.style.display = "none";
        }
      });
    }
  }

  setInterval(() => {
    applyAdminAndLogoutLayoutV6();
  }, 500);

})();
